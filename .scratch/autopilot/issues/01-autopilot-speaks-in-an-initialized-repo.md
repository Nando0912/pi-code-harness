# 01: Autopilot speaks in an initialized repo

Spec: docs/specs/autopilot.md

**What to build:** In a repo where `/harness-init` has run (a glossary or a specs folder exists), every user message gets the Autopilot section added to the system prompt, carrying the Triage rules: answer questions, explanations and trivial edits directly; send a feature, a bug or a change request into the Stages; when unsure, ask exactly "Start a feature for this, or just answer?" and wait. The Autopilot is silent in a repo that is not initialized, and for any message that starts with `/`. First tracer bullet: the `autopilotTurn` seam plus the `before_agent_start` hook.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] `autopilotTurn` returns the Triage section in an initialized repo with no Features
- [x] `autopilotTurn` returns `null` when the repo is not initialized
- [x] `autopilotTurn` returns `null` for a message starting with `/`
- [x] The section contains the exact unsure-Triage question
- [x] The `before_agent_start` hook appends the section when `autopilotTurn` returns one, and changes nothing otherwise (checked live in ticket 06: a real model turn quoted the Triage question and saw harness_advance)
- [x] README gains a short Autopilot paragraph
