# Set up pstack

In this page you install the plugin, pick which models pstack uses, and run your first task. Setup is one command plus a short conversation.

## Install the plugin

From any directory, run:

```bash
codex plugin marketplace add pstack-ports/codex-pstack
codex plugin add pstack@codex-pstack
```

Start a new Codex session in the project where you want to use pstack. The installed skills appear as `pstack:<name>`, such as `$pstack:setup-pstack`. The [Codex adapter](../harness/codex.md) covers the other differences.

## Pick your models

Every unconfigured role inherits the parent model and reasoning effort. If your chat already uses GPT-6.3 Astra with `persistent`, you can skip setup. For a configured role, use `inherit-parent` or `auto` to follow both settings as they change. Specifying only a model leaves the effort up to Codex.

To override a role, run [`$pstack:setup-pstack`](../../.agents/skills/setup-pstack/SKILL.md). It detects the models available in your session, asks for a reasoning budget, and shows each role. It saves your choices in `.codex/pstack-models.md` at the project root.

For personal settings, ask setup to save your choices globally. The file lives at `~/.codex/pstack-models.md` by default, or `$CODEX_HOME/pstack-models.md` if you set `CODEX_HOME`. Pstack reads the personal file only when the project file is absent.

If you previously saved `pstack-models.md` under `.agents`, move it to the corresponding location above or rerun setup. Pstack no longer reads the old location.

If your session offers `persistent` for GPT-6.3 Astra, you can request it for a specific role or panel seat. This example sets it for feature and refactoring work.

```text
feature, refactoring: gpt-6.3-astra persistent
```

The `large` budget keeps explicit efforts. It never raises a role to `persistent` on its own. The `medium` budget lowers each explicit effort by one supported level and `small` lowers it by two. With GPT-6.3 Astra's full set of levels, `persistent` becomes `ultra` or `max`, respectively.

To restore inheritance, delete the role's line or set it to `inherit-parent`. Rerunning `$pstack:setup-pstack` replaces recognized old defaults, tells you which ones changed, and keeps your other choices.

For a panel role the value is a list, and one subagent runs per entry, so the list length sets the panel size. Setup also configures `swarm workers`, the default model for every `/swarm` worker unless a race names a model for each arm.

## Accept the verification offers, or don't

At the end of setup, `/setup-pstack` looks for a way to prove app behavior in your project, either a `verify-*` skill or an existing harness. If it finds neither, it offers once to generate one with [`/create-verification-skill`](../../.agents/skills/create-verification-skill/SKILL.md).

Say yes and it writes `.agents/skills/verify-<app>/`, a project-local skill that teaches agents to drive your app the way a user does. It proves the skill works once before handing it over. Say no and setup moves on. You can run `/create-verification-skill` yourself any time. [Verify and ship](./06-verify-and-ship.md#create-a-project-verification-skill) covers it in depth.

If you're new to pstack, say yes. An agent that can check its own work keeps going until the check passes. An agent that can't hands every result back to you to check by hand. Of everything in this guide, the verification skill pays off the most.

Then setup offers once to generate a formal verification skill with [`/create-formal-verification-skill`](../../.agents/skills/create-formal-verification-skill/SKILL.md), unless the project already has one. Tests check the cases someone thought to write. A formal verification skill checks one key property of your code, such as "a job never runs twice at once", in every case within a stated scope. Say yes when your code has concurrency, retries, a state machine, or a parser, where a bug is costly and tests rarely reach the case that breaks. Otherwise say no, and run it later if that changes. [Verify and ship](./06-verify-and-ship.md#prove-a-property-with-a-formal-verification-skill) covers it.

After setup, the next pstack task reads the file. A restart is unnecessary.

## Keep the cost in check

pstack spends extra tokens on subagents and review panels. That's the price of the rigor. To spend fewer:

- Rerun `/setup-pstack` and pick a smaller reasoning budget or cheaper models. A strong model in the main chat with cheaper, faster models in the code roles is a good split.
- Set a role to `auto` or `inherit-parent` so it runs on the chat's own model.
- Shorten a panel list. Each entry runs one subagent.
- Save `/poteto-mode` for work that needs rigor. A small, obvious edit doesn't.

## Run your first task

Pick something real but small, and describe it the way you'd describe it to a colleague:

```text
/poteto-mode add a --json flag to this command. text output stays byte-identical. verify both.
```

Watch the todo list. Its first items are the matched playbook's steps copied in, the Feature playbook for this prompt.

From here you can type normal follow-ups. Invoke `$pstack:poteto-mode` for each task that needs it.

Next: [Route work through `/poteto-mode`](./02-poteto-mode.md).
