import { setTimeout as delay } from "node:timers/promises";
import { parseArgs as parseFlags } from "node:util";
import {
  GhGitHubReader,
  WatcherQueryError,
  discoverStack,
  resolveContext,
} from "./github.ts";
import {
  runQueued,
  runSimple,
  statusQueryVerdict,
  verdictFactory,
  type WatchClock,
} from "./policy.ts";
import { renderJson, renderPretty } from "./render.ts";
import type * as T from "./types.ts";
import { nonEmpty, parsePrNumber } from "./types.ts";
export interface CliOptions {
  readonly owner: string | null;
  readonly repo: string | null;
  readonly pr: T.PrNumber | null;
  readonly mode: T.WatchMode;
  readonly stackPrs: readonly T.PrNumber[];
  readonly statusOnly: boolean;
  readonly pretty: boolean;
  readonly polling: T.PollingOptions;
}

// Use only built-ins at runtime. Installing packages here changes the Codex plugin.
const help = `Usage: watch-pr [options]

Watch one pull request, a connected stack, or an immutable queued stack.
JSON (NDJSON while polling) is the default; --pretty renders human text.

Options:
  --owner <owner>             GitHub repository owner
  --repo <repo>               GitHub repository name
  --pr <number>               pull request number
  --stack                     watch the connected open stack
  --queued-stack              watch the captured stack until all PRs merge
  --stack-prs <n,...>         frozen bottom-to-top queue (queued mode only)
  --interval <seconds>        poll interval (default: 60)
  --sweep-interval <seconds>  whole-stack sweep interval (default: 300)
  --timeout <seconds>         deadline in seconds, 0 disables it (default: 0)
  --max-query-errors <count>  consecutive query-error budget (default: 5)
  --status-only               print one status table and exit 0
  --allow-draft               do not treat a draft as a merge gate
  --pretty                    render human text instead of JSON
  -h, --help                  display help for command
`;

function seconds(option: string, value: string, allowZero = false): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || (allowZero ? parsed < 0 : parsed <= 0))
    throw new Error(
      `option '${option} <seconds>' argument '${value}' is invalid`
    );
  return parsed;
}

function prNumber(value: string): T.PrNumber {
  return parsePrNumber(Number(value.replace(/^#/, "")));
}

export function parseArgs(argv: readonly string[]): CliOptions | null {
  const { values } = parseFlags({
    args: [...argv],
    options: {
      help: { type: "boolean", short: "h" },
      owner: { type: "string" },
      repo: { type: "string" },
      pr: { type: "string" },
      stack: { type: "boolean" },
      "queued-stack": { type: "boolean" },
      "stack-prs": { type: "string" },
      interval: { type: "string", default: "60" },
      "sweep-interval": { type: "string", default: "300" },
      timeout: { type: "string", default: "0" },
      "max-query-errors": { type: "string", default: "5" },
      "status-only": { type: "boolean" },
      "allow-draft": { type: "boolean" },
      pretty: { type: "boolean" },
    },
  });
  if (values.help) return null;
  if (values.stack && values["queued-stack"])
    throw new Error("--stack cannot be used with --queued-stack");
  if (values["stack-prs"] !== undefined && !values["queued-stack"])
    throw new Error("--stack-prs requires --queued-stack");

  const stackPrs =
    values["stack-prs"]?.split(",").map((part) => prNumber(part.trim())) ?? [];
  if (new Set(stackPrs).size !== stackPrs.length)
    throw new Error("--stack-prs contains a duplicate PR");
  const maxQueryErrors = Number(values["max-query-errors"]);
  if (!Number.isInteger(maxQueryErrors) || maxQueryErrors <= 0)
    throw new Error("--max-query-errors must be a positive integer");

  return {
    owner: values.owner ?? null,
    repo: values.repo ?? null,
    pr: values.pr === undefined ? null : prNumber(values.pr),
    mode: values["queued-stack"]
      ? "queued-stack"
      : values.stack
        ? "stack"
        : "single",
    stackPrs,
    statusOnly: values["status-only"] ?? false,
    pretty: values.pretty ?? false,
    polling: {
      interval: seconds("--interval", values.interval),
      sweepInterval: seconds("--sweep-interval", values["sweep-interval"]),
      timeout: seconds("--timeout", values.timeout, true),
      maxQueryErrors,
      allowDraft: values["allow-draft"] ?? false,
    },
  };
}

export interface CliRuntime {
  readonly reader: T.GitHubReader;
  readonly clock: WatchClock;
  readonly stdout: (value: string) => void;
  readonly stderr: (value: string) => void;
}
function realRuntime(): CliRuntime {
  return {
    reader: new GhGitHubReader(),
    clock: {
      now: () => performance.now() / 1_000,
      observedAt: () => new Date().toISOString(),
      sleep: async (seconds) => {
        await delay(seconds * 1_000);
      },
    },
    stdout: (value) => process.stdout.write(value),
    stderr: (value) => process.stderr.write(value),
  };
}
export async function main(
  argv: readonly string[],
  runtime: CliRuntime = realRuntime()
): Promise<number> {
  let options: CliOptions | null;
  try {
    options = parseArgs(argv);
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    runtime.stderr(`error: ${error.message}\n`);
    return 64;
  }
  if (options === null) {
    runtime.stdout(help);
    return 0;
  }
  const render = options.pretty ? renderPretty : renderJson;
  const emit = (verdict: T.ProgressVerdict): void =>
    runtime.stdout(render(verdict));
  let contexts: T.NonEmpty<T.PrContext>;
  try {
    const seed = await resolveContext({
      reader: runtime.reader,
      owner: options.owner,
      repo: options.repo,
      pr: options.pr ?? options.stackPrs[0] ?? null,
    });
    contexts =
      nonEmpty(options.stackPrs.map((number) => ({ ...seed, number }))) ??
      (options.mode === "single"
        ? [seed]
        : await discoverStack(runtime.reader, seed));
  } catch (error) {
    if (!(error instanceof WatcherQueryError)) throw error;
    const verdict = statusQueryVerdict(
      verdictFactory(runtime.clock, options.mode),
      1,
      error.failure
    );
    runtime.stdout(render(verdict));
    return verdict.exitCode;
  }
  const dependencies = { reader: runtime.reader, clock: runtime.clock, emit };
  const verdict =
    options.mode === "queued-stack" && !options.statusOnly
      ? await runQueued({ dependencies, contexts, options: options.polling })
      : await runSimple({
          dependencies,
          contexts,
          mode: options.mode,
          statusOnly: options.statusOnly,
          options: options.polling,
        });
  runtime.stdout(render(verdict));
  return verdict.exitCode;
}
