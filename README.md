# pstack for Codex

This project is a Codex adoption of the original pstack plugin.

Install pstack from GitHub through the Codex CLI by running the following commands from any directory. Then start a new Codex session and invoke a skill such as `$pstack:poteto-mode`.

```bash
codex plugin marketplace add pstack-ports/codex-pstack
codex plugin add pstack@codex-pstack
```

## Keep poteto-mode active through compaction

On macOS or Linux with Python 3, review and trust the pstack `SessionStart` hook in Codex via `/hooks` or **Settings → Hooks**. Start a task with `$pstack:poteto-mode`. After each compaction, the hook restores the skill, Codex adapter and current playbook for that task.

The workflow saves the goal and next step in a private temporary file per thread and clears it when the task ends. If hooks are disabled, the sandbox prevents checkpoints or the temporary file is gone, invoke `$pstack:poteto-mode` again with the next step.

If you set a custom compaction threshold, leave room for the restored instructions. The Investigation playbook and shared instructions used about 6,500 tokens in a local test. A threshold close to the size of the retained conversation can trigger another compaction right away.

## License

MIT
