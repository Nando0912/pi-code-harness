# 05: One active Feature

Spec: docs/specs/autopilot.md

**What to build:** Only one Feature is active at a time: the most recently changed Feature that isn't done. Creating a second Feature while one is active is refused. Done Features are ignored. When the user's message clearly concerns a different Feature, the Autopilot section tells the model to ask which one.

**Blocked by:** 03.

**Status:** ready-for-agent

- [ ] With several Features, the most recently changed not-done one is active
- [ ] Done Features are never chosen
- [ ] Creating a Feature while another is active is rejected with its name
- [ ] Once the active Feature is done, a new one can be created
- [ ] The section includes the instruction to ask which Feature when the message concerns another one
