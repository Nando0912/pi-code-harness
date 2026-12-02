---
description: Detect the current workflow stage and give the next command
argument-hint: "[feature idea]"
---
Load the `strategic-workflow` skill (`/skill:strategic-workflow`) and follow it.

Inspect disk state without editing anything:
1. Does `docs/specs/*.md` exist? List the files.
2. Does `tickets/` exist? Which tickets are open, closed, blocked?
3. Run `git status --short` and `git log --oneline -10`.

Then report in this order:
- Current stage (number and name from the skill).
- Evidence from disk, one line each.
- The single next command to run.

Feature idea: "$ARGUMENTS"
If the idea above is non-empty, recommend starting `/skill:grill-with-docs $ARGUMENTS` and stop. Otherwise derive the next command from disk state.
