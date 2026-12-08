# 06: Release readiness

Spec: docs/specs/autopilot.md

**What to build:** The Autopilot is documented and proven end to end in real Pi. The strategic-workflow skill describes the Autopilot, its Gates and the `/` bypass; CHANGELOG has a minor-version entry; an RPC smoke test in an isolated agent dir shows the tool and command registered and the section added; the pack check stays green with no new runtime dependencies.

**Blocked by:** 02, 04, 05.

**Status:** ready-for-agent

- [ ] strategic-workflow skill updated
- [ ] CHANGELOG entry for the next minor version
- [ ] RPC smoke test: `/harness-autopilot status` works and `harness_advance` is listed
- [ ] Full test suite, typecheck and pack check pass
