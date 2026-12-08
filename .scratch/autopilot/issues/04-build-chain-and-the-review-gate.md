# 04: Build chain and the review Gate

Spec: docs/specs/autopilot.md

**What to build:** After the tickets Gate, tdd → implement → code-review chain with no Gate between them. Code-review runs once per Feature, after the last ticket closes, from the Feature's start commit. Findings are reported with "Fix them now, or mark the Feature done?": "fix" returns to implement and then reviews again; "done" closes the Feature and the Autopilot suggests `/skill:retro` in one line.

**Blocked by:** 03.

**Status:** ready-for-agent

- [ ] tdd, implement and code-review advance without a Gate
- [ ] The code-review instruction names the Feature's start commit as the review base
- [ ] The review Gate asks the exact question
- [ ] "fix" returns to implement and leads to a new review
- [ ] "done" marks the Feature done and the next turn suggests `/skill:retro`
- [ ] Skips past the review Gate are rejected
