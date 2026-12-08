# 02: Toggle per repo

Spec: docs/specs/autopilot.md

**What to build:** `/harness-autopilot on|off|status` turns the Autopilot on or off for the current repo. The choice lives in `.pi/harness.json` as `{"autopilot": false}`; a missing file or key means on; there is no environment variable. `status` reports on or off and why (not initialized, toggled off, or on). `/harness-init` adds the toggle file to `.gitignore`, idempotently.

**Blocked by:** 01.

**Status:** ready-for-agent

- [ ] `off` writes the toggle and `autopilotTurn` then returns `null`
- [ ] `on` clears it and the section comes back
- [ ] Missing file or key means on
- [ ] `status` names the state and the reason
- [ ] Existing keys in `.pi/harness.json` are kept; invalid JSON is reported, never overwritten
- [ ] `/harness-init` adds the ignore line once; a second run changes nothing
- [ ] README Commands section documents `/harness-autopilot`
