"""Run the configured hook against either a checkout or an installed plugin."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(os.environ.get("PSTACK_ROOT", Path(__file__).resolve().parents[1]))
SKILL = ROOT / ".agents/skills/poteto-mode"
HOOK = json.loads((ROOT / "hooks/hooks.json").read_text())["hooks"]["SessionStart"][0]


class CompactionTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="poteto test ")
        self.addCleanup(temp.cleanup)
        self.env = dict(os.environ, PLUGIN_ROOT=str(ROOT), TMPDIR=temp.name,
                        CODEX_THREAD_ID="thread-a")

    def command(self, *args, check=True):
        return subprocess.run(
            [sys.executable, "-I", ROOT / "hooks/poteto.py", *args],
            env=self.env, cwd=self.env["TMPDIR"], capture_output=True,
            text=True, check=check,
        )

    def compact(self, session="thread-a", source="compact"):
        event = dict(hook_event_name="SessionStart", source=source, session_id=session)
        return subprocess.run(
            HOOK["hooks"][0]["command"], shell=True, env=self.env, cwd=self.env["TMPDIR"],
            input=json.dumps(event), text=True, capture_output=True, check=True,
        ).stdout

    def context(self, **kwargs):
        output = json.loads(self.compact(**kwargs))["hookSpecificOutput"]
        self.assertEqual(output["hookEventName"], "SessionStart")
        return output["additionalContext"]

    def test_repeated_recovery_and_completion(self):
        self.assertEqual(HOOK["matcher"], "^compact$")
        self.assertEqual(self.compact(), "")
        path = Path(self.command("save", "investigation", "private goal", "private step").stdout.strip())
        self.assertEqual(path.stat().st_mode & 0o777, 0o600)
        for _ in range(3):
            text = self.context()
            self.assertIn(str(path), text)
            self.assertNotIn("private goal", text)
            self.assertNotIn("private step", text)
            for file in ("references/codex.md", "SKILL.md", "playbooks/investigation.md"):
                self.assertIn((SKILL / file).read_text(), text)
        self.command("clear")
        self.command("clear")
        self.assertEqual(self.compact(), "")

    def test_update_and_session_isolation(self):
        self.command("save", "investigation", "goal", "trace")
        self.assertEqual(self.compact(source="startup"), "")
        self.assertEqual(self.compact(session="thread-b"), "")
        self.env["CODEX_THREAD_ID"] = "thread-b"
        self.command("save", "figure-it-out", "other", "plan")
        self.assertIn("playbooks/investigation.md", self.context())
        self.assertIn("figure-it-out/SKILL.md", self.context(session="thread-b"))
        self.env["CODEX_THREAD_ID"] = "thread-a"
        path = Path(self.command("save", "bug-fix", "goal", "reproduce").stdout.strip())
        self.assertEqual(json.loads(path.read_text())["step"], "reproduce")
        self.assertIn("playbooks/bug-fix.md", self.context())
        self.assertNotIn("playbooks/investigation.md", self.context())
        self.command("clear")
        self.assertIn("figure-it-out/SKILL.md", self.context(session="thread-b"))

    def test_largest_playbook_fits_hook_output_budget(self):
        largest = max((SKILL / "playbooks").glob("*.md"), key=lambda p: p.stat().st_size)
        self.command("save", largest.stem, "goal", "step")
        text = self.context()
        self.assertIn(largest.read_text(), text)
        self.assertLess(len(text.encode()), 4 * HOOK["hooks"][0]["additionalContextLimit"])

    def test_invalid_state_stays_inactive(self):
        path = Path(self.command("save", "feature", "goal", "step").stdout.strip())
        self.assertEqual(self.compact(session="../thread-a"), "")
        for value in ("{", "[]", "{}", '{"playbook":"../SKILL","step":"x","goal":"y"}'):
            path.write_text(value)
            self.assertEqual(self.compact(), "")
        self.assertNotEqual(self.command("save", "missing", "goal", "step", check=False).returncode, 0)
        del self.env["CODEX_THREAD_ID"]
        self.assertNotEqual(self.command("clear", check=False).returncode, 0)


if __name__ == "__main__":
    unittest.main()
