# Autopilot

status: approved
label: ready-for-agent

## Problem Statement

To take a change from idea to reviewed code with pi-code-harness, the user has to know the Stages and type each skill by hand, in order: `/skill:setup-matt-pocock-skills`, `/skill:grill-with-docs`, `/skill:to-spec`, `/skill:to-tickets`, `/skill:tdd`, `/skill:implement`, `/skill:code-review`. They have to remember which Stage a Feature is in, and nothing stops them from skipping one. The workflow only works for users who already know it by heart.

## Solution

An **Autopilot** that runs the Stages under the hood. The user just talks to Pi. On every message, the Autopilot first runs **Triage**: questions, explanations and trivial edits are answered directly, and a feature, a bug or a change request starts a **Feature**. For an active Feature, the Autopilot tells the model which Stage comes next, and the model loads that Stage's skill. The Autopilot stops at four **Gates** for the user's approval: end of grill, spec approval, tickets approval, and the review decision. Progress lives in a committed **Feature State** file that only a validated tool can change, so no Stage or Gate can be skipped. The user can turn the Autopilot off per repo, or bypass it for one message by typing a `/` command.

## User Stories

1. As a developer, I want to describe a feature in plain words and have the workflow start on its own, so that I don't have to remember skill names.
2. As a developer, I want questions and explanations answered directly, so that a simple question never starts a grill.
3. As a developer, I want trivial edits (a typo, a rename) done directly, so that small changes stay fast.
4. As a developer, I want a bug report or change request to start a Feature, so that real changes go through the full workflow.
5. As a developer, I want the Autopilot to ask "Start a feature for this, or just answer?" when it can't tell, so that it never guesses wrong silently.
6. As a developer in a repo with no issue-tracker config, I want setup to run first on my first Feature, so that the later Stages have a tracker to publish to.
7. As a developer, I want setup to run only once per repo, so that I'm not asked about the tracker again.
8. As a developer, I want the grill to start right after Triage creates a Feature, so that open decisions are resolved before any spec is written.
9. As a developer, I want the Autopilot to stop at the end of the grill and ask whether we share an understanding, so that I control when grilling ends.
10. As a developer, I want "approve" or "yes" to pass a Gate, so that moving on takes one word.
11. As a developer, I want any other reply at a Gate to count as feedback, so that the current Stage is reworked and the Gate asked again.
12. As a developer, I want the spec written right after the grill Gate passes, so that I don't have to ask for it.
13. As a developer, I want to approve the spec before tickets are cut, so that tickets come from a spec I agreed to.
14. As a developer, I want to approve the tickets before any code is written, so that I control the scope of the change.
15. As a developer, I want tdd, implement and code-review to chain without stopping once the tickets Gate passes, so that the build runs unattended.
16. As a developer, I want code-review to run once per Feature, after the last ticket closes, so that the whole change is reviewed together.
17. As a developer, I want code-review to review from the commit where the Feature started, so that unrelated earlier commits are not reviewed.
18. As a developer, I want the review findings reported with the question "Fix them now, or mark the Feature done?", so that I decide what happens to the findings.
19. As a developer, I want "fix them now" to send the fixes through implement and run the review again, so that fixes are reviewed too.
20. As a developer, I want "mark the Feature done" to close the Feature and suggest `/skill:retro` in one line, so that I can reflect when I choose to.
21. As a developer, I want retro, zoom-out and improve-codebase-architecture to stay manual, so that the Autopilot only runs the delivery Stages.
22. As a developer, I want the Autopilot to know which Stage a Feature is in after I restart Pi, so that work resumes where it stopped.
23. As a developer, I want the Feature State committed with the repo, so that teammates and my other machines see where a Feature stands.
24. As a developer, I want only one Feature active at a time, so that the Autopilot never mixes two changes.
25. As a developer, I want the Autopilot to continue the most recently changed Feature that isn't done, so that I don't have to name it every message.
26. As a developer, I want the Autopilot to ask which Feature I mean when my message clearly concerns a different one, so that it doesn't continue the wrong Feature.
27. As a developer, I want the model to name each Feature with a short slug when it creates it, so that Feature State files have readable names.
28. As a developer, I want the model to be unable to skip a Stage or a Gate, so that the workflow holds even when the model is wrong.
29. As a developer, I want an invalid move rejected with a message saying which Stage or Gate comes first, so that the model can correct itself.
30. As a developer, I want the Autopilot on by default in repos where `/harness-init` has run, so that I get it without configuring anything.
31. As a developer, I want the Autopilot to stay off in repos where `/harness-init` hasn't run, so that it never takes over an unrelated repo.
32. As a developer, I want `/harness-autopilot off` to turn it off for this repo, so that I can work without it.
33. As a developer, I want `/harness-autopilot on` to turn it back on, so that switching is cheap.
34. As a developer, I want `/harness-autopilot status` to show whether it is on, why, and the active Feature with its Stage, so that I know what it will do with my next message.
35. As a developer, I want the on/off choice to stay out of git, so that my preference doesn't change my teammates' setup.
36. As a developer, I want any message that starts with `/` to run exactly what I typed, with no Autopilot that turn, so that I can always drive a Stage by hand.
37. As a developer, I want `/harness-init` to gitignore the on/off file, so that I don't have to.
38. As a developer, I want `/workflow` to keep working as a manual status view, so that existing habits still work.
39. As a developer, I want to abandon the active Feature when I change my mind, so that it stops blocking new Features without deleting its history.

## Implementation Decisions

- **Model-driven steering** (ADR 0001). Each turn, the extension adds an Autopilot section to the system prompt through Pi's `before_agent_start` hook. That section carries the Triage rules, the active Feature, its next Stage and any pending Gate. The model then loads the Stage's skill. User messages are never rewritten.
- **The Autopilot keeps its own Feature State** (ADR 0002). Each Feature has one JSON file under `.pi/harness/features/`, named after the Feature's slug, and it is committed. It records:
  - the Feature's name
  - its current Stage
  - the Gates passed
  - where its spec and tickets live (tracker links or paths)
  - the commit the Feature started from
  - whether it is done
  - when it last changed
- **New module: the Autopilot core.** It is pure, with no Pi imports, and does its file I/O through the existing `FsPort`. It exposes two functions, which are the test seams:
  - `autopilotTurn({ message, fs })`: returns the system-prompt section, or `null` when the Autopilot is inactive this turn.
    - It returns `null` when the repo is not initialized (no glossary and no specs folder), when the toggle is off, or when the message starts with `/`.
    - Otherwise it describes either "no active Feature", with Triage instructions, or the active Feature and its next Stage or Gate.
    - If no tracker config is present, it says setup must run first.
  - `applyMove({ fs, move })`: the only writer of Feature State. It returns either an error naming what must come first, or the new state. Its moves:
    - **Create a Feature**, recording the slug and the start commit. Refused while another Feature is active and not done.
    - **Complete a Stage**.
    - **Pass a Gate**.
    - **Request rework at a Gate.**
    - **Record review findings**, then choose "fix" (back to implement, then review again) or "done".
    - **Abandon the active Feature**, only when the user explicitly asks. The Feature State is kept and marked abandoned, so it is no longer active.
- **Stage order and Gates as a fixed transition table** in the core:
  1. setup (skipped when tracker config exists)
  2. grill, then the grill Gate
  3. spec, then the spec Gate
  4. tickets, then the tickets Gate
  5. tdd, implement and code-review, chained with no Gate between them
  6. the review Gate: "fix" goes back to implement, "done" closes the Feature
- **Gate replies.** At a Gate, "approve" or "yes" passes it. Any other reply is feedback: the current Stage is reworked and the Gate is asked again. The model reports which one happened through `applyMove`.
- **Active Feature selection.** The Feature that isn't done and was changed most recently. If the message clearly concerns another Feature, the prompt tells the model to ask which one.
- **Unsure Triage.** The prompt tells the model to ask exactly "Start a feature for this, or just answer?" and wait.
- **The toggle.** Per repo, `.pi/harness.json` holds `{"autopilot": false}`. A missing file or a missing key means on. There is no environment variable. `/harness-init` adds this file to `.gitignore`.
- **New Pi surface, a thin adapter in the existing extension:**
  - the `before_agent_start` handler, calling `autopilotTurn`
  - a registered tool `harness_advance`, calling `applyMove`
  - the command `/harness-autopilot on|off|status`
- **Spec status.** A `status:` line (`draft` or `approved`) in a local spec is set when the spec Gate passes. The Feature State remains the source of truth either way.
- **Unchanged:** `/workflow` and the strategic-workflow skill stay as manual entry points. The README and strategic-workflow skill are updated to describe the Autopilot and the bypass.

## Testing Decisions

- **Test only external behaviour through the two seams.** Tests call `autopilotTurn` and `applyMove` with an in-memory or temp-dir `FsPort`. They assert the returned prompt section or `null`, the returned error, and the Feature State actually persisted. They never assert private helpers.
- **`autopilotTurn` cases:**
  - inactive when not initialized
  - inactive when toggled off
  - inactive for `/` messages
  - "setup first" when tracker config is missing
  - Triage-only section when there is no active Feature
  - the correct next Stage for each point in the transition table
  - the pending Gate named when one is waiting
  - most recently changed not-done Feature chosen
  - done Features ignored
- **`applyMove` cases:**
  - every valid transition
  - every skip rejected with a message naming what comes first
  - Gate pass and rework
  - review "fix" loop and "done"
  - a second Feature refused while one is active
  - start commit recorded
  - corrupt or missing state reported, never overwritten silently
- **Toggle:** on, off and status, through the same `FsPort`. Plus a test that `/harness-init` adds the ignore line idempotently.
- **Prior art:** the existing doctor, init, setup and update tests: pure core functions, a fake or temp-dir file system, and no Pi imports.
- **Adapter wiring** (hook, tool, command) gets no unit tests. One `pi --mode rpc` smoke test in an isolated agent dir confirms the tool and command are registered and the hook adds the section, as was done for earlier releases.

## Out of Scope

- Automating `retro`, `zoom-out` or `improve-codebase-architecture` (manual; retro is only suggested).
- Rewriting or routing user messages deterministically (rejected in ADR 0001).
- Reading Feature progress from the issue tracker (rejected in ADR 0002).
- Several active Features at once.
- Renaming a Feature after creation.
- Resuming an abandoned Feature.
- A global or environment-variable off switch.
- Changing the vendored skills' content.

## Further Notes

- Vocabulary follows `GLOSSARY.md`: Autopilot, Stage, Triage, Gate, Feature, Feature State.
- Releasing this is a minor-version bump with a CHANGELOG entry. The new command and tool are additions, not breaking changes.
