# 03: A Feature through the three planning Gates

Spec: docs/specs/autopilot.md

**What to build:** A `harness_advance` tool, backed by the `applyMove` seam, is the only writer of Feature State (one committed JSON file per Feature under `.pi/harness/features/`). Triage creates a Feature with a model-chosen slug and the current commit as its start commit. If no tracker config exists, setup is the first Stage. Then grill → grill Gate → spec → spec Gate → tickets → tickets Gate. At a Gate, "approve"/"yes" passes; anything else is rework of the current Stage and the Gate is asked again. Moves that skip a Stage or Gate are rejected with a message naming what comes first. The Autopilot section shows the active Feature, its next Stage, and any pending Gate.

**Blocked by:** 01.

**Status:** ready-for-agent

- [ ] Creating a Feature persists slug, Stage, start commit and timestamp
- [ ] Setup is the first Stage only when tracker config is missing
- [ ] Every valid transition up to the tickets Gate is accepted and persisted
- [ ] Every skip is rejected with a message naming the missing Stage or Gate
- [ ] Gate pass advances; rework keeps the Stage and re-asks the Gate
- [ ] Corrupt or missing Feature State is reported, never silently overwritten
- [ ] `autopilotTurn` names the active Feature, its next Stage, and a pending Gate
- [ ] The tool is registered in the extension
