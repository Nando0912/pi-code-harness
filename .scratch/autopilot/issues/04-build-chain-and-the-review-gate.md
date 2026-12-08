# 04: Build chain and the review Gate

Spec: docs/specs/autopilot.md

**What to build:** After the tickets Gate, tdd → implement → code-review chain with no Gate between them. Code-review runs once per Feature, after the last ticket closes, from the Feature's start commit. Findings are reported with "Fix them now, or mark the Feature done?": "fix" returns to implement and then reviews again; "done" closes the Feature and the Autopilot suggests `/skill:retro` in one line.

**Blocked by:** 03.

**Status:** done

- [x] tdd, implement and code-review advance without a Gate
- [x] The code-review instruction names the Feature's start commit as the review base
- [x] The review Gate asks the exact question
- [x] "fix" returns to implement and leads to a new review
- [x] "done" marks the Feature done and the reply to that move suggests `/skill:retro` once (not repeated on later turns)
- [x] Skips past the review Gate are rejected
