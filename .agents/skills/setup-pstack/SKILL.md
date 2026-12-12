---
name: setup-pstack
description: Configure the available Codex models and reasoning effort pstack uses per role. Use for $pstack:setup-pstack, configure pstack models, pstack budget, or changing model choices.
---

Before following this workflow, read the [Codex adapter](../poteto-mode/references/codex.md) once per session.

# Setup pstack

Write `.agents/pstack-models.md` in the active project. Use `~/.agents/pstack-models.md` only when the user asks for personal settings. Project settings take precedence. Every pstack skill explicitly reads this configuration through the adapter; it is not an automatically applied Codex rule.

## 1. Detect available choices and load current state

Use the [Codex adapter](../poteto-mode/references/codex.md#models-and-reasoning) to discover each model's supported reasoning levels. Offer `gpt-6.3-astra persistent` for a role or panel seat only when this session lists `persistent` for GPT-6.3 Astra. Do not infer entitlement from public documentation or copy a model slug from upstream. If the host cannot enumerate overrides, offer `inherit-parent` and `auto`. Ask for a validated model only when the user wants an override.

Read project configuration first, otherwise personal configuration. The default role-to-model mapping is the shape in section 3. If a configuration file already exists, read it and treat its `# budget` line and its role values as the current choices. Otherwise start from those defaults. A line whose role is not in section 3, such as `hardest tasks`, `architect runners`, `reflect tooling`, or `why investigators`, is from a retired role. Drop it.

Older defaults put another Gemini model, then `gemini-4-neon-high`, in the panel seat. So in any rule, a `gemini-4-neon-high` entry, or a `gemini-4-*` entry other than `gemini-4-neon-*`, in a panel role (`arena runners`, `arena cross-judge pool`, `interrogate reviewers`) is an old default. Each one becomes `gemini-4-neon-xhigh`. A Gemini 4 Neon entry at any other level is the user's choice and stays. Tell the user which entries you replaced.

A file without the `# defaults: 3` line comes from an older setup. That setup wrote a line for every role, so some of its values are old defaults, not choices. Before section 2, replace these values:

- An `arena cross-judge pool` list of exactly one `claude-fable-*` entry, one `claude-opus-*` entry, and one `gemini-*` entry, in any order, takes the role's section 3 list. Fable and Opus are one vendor, so the Fable entry could judge only where the Opus entry also could.
- A list of exactly three `inherit-parent` entries in `arena cross-judge pool` is the previous default for that pool. It takes the role's section 3 list.
- A legacy `# budget: unlimited` line becomes `# budget: large`, preserving explicit efforts.
- If the file has no `# defaults: 2` line either, an old slug is one that matches `grok-*`. An old slug in `feature, refactoring`, `bug-fix`, `perf-issue`, `hillclimb`, or `swarm workers` takes the role's section 3 default. In a panel role (`arena runners`, `arena cross-judge pool`, `interrogate reviewers`), a list of exactly one `claude-opus-*` entry and one old slug, in either order, takes the role's section 3 list. In any other list, each old slug becomes `inherit-parent`.

Every other value is the user's choice and stays, including an old slug in any other role and every `inherit-parent` or `auto` value. Tell the user which values you replaced.

With no file, every role inherits the parent model and reasoning. `arena runners` and `interrogate reviewers` are three seats on the parent model. `arena cross-judge pool` is two.

## 2. Choose the budget and models

Use the available user-input tool, or a concise text question when it is unavailable. Offer:

- `inherit-parent` — keep the session's model and reasoning
- `large` — keep each explicit effort
- `medium` — lower each explicit effort one supported level
- `small` — lower each explicit effort two supported levels

A budget leaves `inherit-parent`, `auto`, and model-only entries unchanged. For each explicit effort, count steps down the selected model's supported levels and stop at the lowest. GPT-6.3 Astra's full ladder is `persistent` > `ultra` > `max` > `xhigh` > `high` > `medium` > `low`. Skip levels the session omits. Starting at `persistent` on this full ladder, `large` keeps `persistent`, `medium` selects `ultra`, and `small` selects `max`. Apply a budget change once. Keep saved efforts on an unchanged rerun.

Gemini 4 Neon slugs run from `low` to `xhigh` with no `max` or `fast` slug, so its seat runs at `gemini-4-neon-xhigh`, its top slug. A Gemini 4 Neon entry in a panel role takes its own target, `xhigh` moved by the budget, so `large` keeps `gemini-4-neon-xhigh`, `medium` writes `gemini-4-neon-high`, and `small` writes `gemini-4-neon-medium`.

Show all roles and their values, plus any removed retired roles. Let the user accept or change specific roles. A scalar role takes `inherit-parent`, `auto`, `<validated-model>`, or `<validated-model> <validated-effort>`. Panel roles take comma-separated entries; every entry, including aliases, creates one seat. `arena cross-judge pool` is a pool, but Arena runs one judge. It tries only values from a vendor other than the parent's, in list order, so order it by preference. Fable and the other Claude models are one vendor. An `inherit-parent` or `auto` value never judges.

## 3. Validate and write

Validate each explicit model and effort together before applying a budget or writing the file. If the pair is unavailable, explain the issue and keep the previous configuration until the user chooses a valid value. Never guess a replacement or append an effort to a model ID.

Write the complete file idempotently, preserving the chosen scope. No YAML frontmatter is needed. Default shape:

```text
# pstack model configuration. Missing roles inherit the parent.
# defaults: 3
# budget: inherit-parent
feature, refactoring: inherit-parent
bug-fix: inherit-parent
perf-issue: inherit-parent
hillclimb: inherit-parent
judgment and prose: inherit-parent
arena runners: inherit-parent, inherit-parent, inherit-parent
arena cross-judge pool: inherit-parent, inherit-parent
swarm workers: inherit-parent
interrogate reviewers: inherit-parent, inherit-parent, inherit-parent
```

Role labels can contain commas. Split a line at its first colon before parsing its scalar or panel value. Do not change Codex's global model configuration, managed settings, or `AGENTS.md`.

## 4. Confirm and offer verification

Report the written path and any supported-override limitations. The next pstack task reads the file; a restart is unnecessary.

Check whether the project has a way to drive the real app for proof (a `verify-*` skill, or an existing harness). If not, offer once: "want a project-local verification skill, so agents can drive the app the way a user does and prove changes work? I can generate one with $pstack:create-verification-skill." On yes, invoke `$pstack:create-verification-skill` (resolves wherever pstack is installed: workspace, user, or plugin). On no, move on without pushing.

Check whether the project already has a formal verification skill (a project skill that runs a model checker, a proof, or another verifier against the code). If not, offer once: "want a formal verification skill, so agents can prove a key property of your code holds in every case in scope, not only the cases tests reach? I can generate one with $pstack:create-formal-verification-skill." On yes, invoke `$pstack:create-formal-verification-skill` (resolves wherever pstack is installed: workspace, user, or plugin). On no, move on without pushing.

New skills always go in `.agents/skills/`.
