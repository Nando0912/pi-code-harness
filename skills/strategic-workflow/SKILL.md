---
name: strategic-workflow
description: Staged workflow for building a feature with this harness - plan (grill, spec, tickets), build (tdd, implement, code-review, retro) and maintenance. Use when asked how to work on a feature, which stage comes next, or how to plan, build or review. Includes stage contracts and a decision table.
---

# Strategic Programming Workflow

Follow the stages in order. Do not skip a stage or start a later stage before the earlier one's output exists on disk. Invoke every stage as `/skill:<name>`.

## Autopilot

In a repo where `/harness-init` has run, the Autopilot runs these stages for the user; they do not have to type skill names. Its section in the system prompt is the source of truth for the current Feature, and it overrides the manual stage order below:

- **Triage first.** Questions, explanations and trivial edits are answered directly. A feature, a bug or a change request starts a Feature. When unsure, ask "Start a feature for this, or just answer?".
- **Gates.** It stops for the user's approval at the end of the grill, the spec, the tickets, and after code-review ("Fix them now, or mark the Feature done?"). "approve" or "yes" passes a planning Gate; anything else is feedback.
- **Feature State.** Only the `harness_advance` tool changes it (`.pi/harness/features/<feature>.json`); it rejects skipping a stage or a Gate.
- **One active Feature.** Abandon it only when the user explicitly asks.
- **Bypass.** A message that starts with `/` runs exactly as typed. `/harness-autopilot off` turns the Autopilot off for the repo.

## Tool shed - verify before stage 1

Run `/harness-doctor` to check these. Run `/harness-setup` to install the missing prerequisite extensions at pinned versions. Run `/harness-init` to scaffold the docs, `AGENTS.md` commands stub and `.pi/mcp.json`.

Prerequisites (installed by `/harness-setup`, or by hand):

```
pi install npm:@tintinweb/pi-subagents@0.26.3
pi install npm:@juicesharp/rpiv-ask-user-question@2.16.0
```

| Requirement | How to check |
|---|---|
| Skills shipped with this package | `/skill:setup-matt-pocock-skills`, `/skill:grill-with-docs`, `/skill:to-spec`, `/skill:to-tickets`, `/skill:tdd`, `/skill:implement`, `/skill:implement-spec`, `/skill:code-review`, `/skill:retro`, `/skill:improve-codebase-architecture`, `/skill:zoom-out` exist |
| Subagents extension (`@tintinweb/pi-subagents`) | A subagent can be spawned and returns a result; needed by `/skill:implement-spec` and `/skill:code-review` |
| Question UI (`rpiv-ask-user-question`) | `/skill:grill-with-docs` asks structured questions; fall back to plain text if missing |
| Pi's built-in MCP with **Context7** and a **browser MCP** (Playwright) in `.pi/mcp.json` | Context7 answers library questions; the browser opens vendor docs, changelogs and the running app |
| `AGENTS.md` lists commands | `test`, `test <single file>`, `typecheck`, `lint`, `dev` |
| Git worktrees, worktree-safe tests | Two worktrees can run the suite concurrently: no fixed ports, per-checkout DB and temp dirs |
| Docs scaffold | `GLOSSARY.md`, `docs/adr/`, `docs/specs/`, `tickets/` (if local tracker) |

## Stage flow

```mermaid
flowchart TB
    subgraph PLAN["PLAN — one unbroken context window (never /clear or /compact between 2→4)"]
        direction LR
        S1["1 /skill:setup-matt-pocock-skills<br/>once per repo"]
        S2["2 /skill:grill-with-docs &lt;idea&gt;<br/>interview until no open decisions"]
        S3["3 /skill:to-spec<br/>→ docs/specs/&lt;name&gt;.md"]
        S4["4 /skill:to-tickets<br/>→ tracer-bullet tickets + blocking edges"]
        S1 --> S2 --> S3 --> S4
    end

    subgraph BUILD["BUILD — fresh context per ticket"]
        direction LR
        S5["5 /skill:tdd<br/>RED: failing tests at the agreed seams"]
        S6["6 /skill:implement (one ticket, supervised)<br/>or /skill:implement-spec (all tickets, parallel subagents)<br/>GREEN: make them pass"]
        S7["7 /skill:code-review<br/>standards ∥ spec fidelity"]
        S8["8 /skill:retro<br/>land lessons in AGENTS.md / skills / mcp.json"]
        S5 --> S6 --> S7 --> S8
        S7 -. fix findings .-> S6
    end

    subgraph MAINT["MAINTENANCE"]
        direction LR
        M1["/skill:improve-codebase-architecture<br/>every 3–5 specs, pick ONE item"]
        M2["/skill:zoom-out<br/>multi-session: re-read specs/, adr/, GLOSSARY, tickets"]
    end

    S4 ==>|"tickets exist on disk"| S5
    S8 -. lessons feed the next build .-> S2
    M1 -. re-spec the chosen item .-> S3
    M2 -. direction check .-> S2

    style S6 fill:#dbeafe,stroke:#1d4ed8
    style PLAN fill:#f8fafc,stroke:#94a3b8
    style BUILD fill:#f8fafc,stroke:#94a3b8
    style MAINT fill:#fff7ed,stroke:#fb923c
```

Text fallback (same graph):

```
┌─ PLAN ── one unbroken context window; never /clear or /compact between 2→4 ──┐
│  1 /skill:setup-matt-pocock-skills   once per repo                                 │
│  2 /skill:grill-with-docs <idea>     interview until no open decisions  ◄──────┐   │
│  3 /skill:to-spec                    → docs/specs/<name>.md             ◄──┐   │   │
│  4 /skill:to-tickets                 → tracer-bullet tickets + edges       │   │   │
└──────────────┬───────────────────────────────────────────────────────┼───┼───┘
               │ tickets exist on disk                                 │   │
┌─ BUILD ── fresh context per ticket ───────────────────────────────── ┼───┼───┐
│  5 /skill:tdd                        RED   failing tests at agreed seams   │   │   │
│  6 /skill:implement | /skill:implement-spec GREEN make them pass  ◄─ fix ─┐      │   │   │
│  7 /skill:code-review                standards ∥ spec fidelity ────┘      │   │   │
│  8 /skill:retro                      land lessons ─────────────────────────┼───┘   │
└──────────────────────────────────────────────────────────────────────┼───────┘
┌─ MAINTENANCE ────────────────────────────────────────────────────────┼───────┐
│  /skill:improve-codebase-architecture   every 3–5 specs, pick ONE ─────────┘       │
│  /skill:zoom-out                        multi-session direction check → stage 2    │
└──────────────────────────────────────────────────────────────────────────────┘
```

Edges, in words (authoritative if the pictures ever disagree):
- `4 → 5` only once tickets exist on disk.
- `7 → 6` repeat until `/skill:code-review` is clean.
- `8 → 2` retro lessons land before the next grill starts.
- `/skill:improve-codebase-architecture → 3` one chosen item re-enters at `/skill:to-spec`.
- `/skill:zoom-out → 2` a direction check precedes the next grill.

## Stage contracts

### 1. `/skill:setup-matt-pocock-skills` — once per repo
- Decide: issue tracker (default **local files**), triage labels, docs directory.
- Output: the skills' config file. **Commit it.**
- Fail if: not a git repo, or the chosen tracker is not authenticated.

### 2. `/skill:grill-with-docs <feature>` — architect interview
- Input: a one-line feature description from the human.
- Requires: question UI, Context7, browser MCP, `GLOSSARY.md` + `docs/adr/`.
- Behaviour: one question at a time, each with a recommended answer. Update
  `GLOSSARY.md` and `docs/adr/` inline as terms and decisions settle.
- Use the browser to read vendor docs, changelogs and GitHub issues Context7 does
  not index; open the running app to ground UX questions; verify any API or
  pricing claim before it becomes an ADR. Cite the URL in the ADR.
- Human's job: answer every question. "You decide" only when they say it.
- Output: zero open decisions; updated glossary and ADRs.
- Do NOT: write code, clear context, compact context.

### 3. `/skill:to-spec` — master blueprint
- Input: the stage-2 conversation (same context window).
- Behaviour: synthesise, no new interview. Propose the **test seams** explicitly.
- Human's job: check the test seams; they become the `/skill:tdd` molds.
- Output: `docs/specs/<name>.md` (or tracker issue). **Commit it.**
- Fail if: spec contains "TBD", "TODO" or an open question -> return to stage 2.

### 4. `/skill:to-tickets` — daily checklist
- Input: the stage-3 spec (same context window).
- Behaviour: slice **vertically** by user-visible behaviour (tracer bullets), never
  by layer. Declare `blocked-by` edges between tickets.
- Human's job: approve slices and edges.
- Output: tickets in `tickets/` or the tracker. Commit if local.
- Fail if: a ticket exceeds ~1 day of work, or edges are missing.

### 5. `/skill:tdd` — concrete molds
- Normally invoked by `/skill:implement`; invoke directly only to lock a seam before handoff.
- Requires: fast single-file test run, typecheck; the browser MCP if the seam is UI
  (drive the page, assert on what renders, capture console errors).
- Behaviour: red -> green -> refactor, one vertical slice at a time.
- Fail if: tests are flaky or slow. Fix the harness; never edit a test to make it pass.

### 6a. `/skill:implement <ticket>` — one ticket, supervised
- Requires: `/skill:tdd`, `/skill:code-review`, Context7, typecheck.
- Rules: **one ticket per context window.** Fresh context for the next ticket.
  Never run two `/skill:implement` sessions on the same branch.
- Output: green tests, typecheck clean, ticket closed.

### 6b. `/skill:implement-spec <spec>` — whole spec, parallel
- Requires: subagents with parallel execution, **one git worktree per subagent**,
  one integration branch, tickets with blocking edges from stage 4, tracker access
  for every subagent, MCP tools reachable from subagents (e.g. `mcp:context7`).
- Behaviour: run the ready frontier of the ticket graph in parallel, merge onto the
  integration branch, close out with `/skill:code-review`.
- Human's job: review the integration branch and the final review report.
- Fail if: worktrees share ports, databases or temp dirs. Fix before running.

### 7. `/skill:code-review` — building inspector
- Requires: subagents (standards review ∥ spec-fidelity review), the stage-3 spec
  on disk, coding standards written in `AGENTS.md`.
- Output: findings list. Human triages; real issues go back through `/skill:implement`.

### 8. `/skill:retro` — debrief
- Output: concrete environment improvements. **Apply immediately** to `AGENTS.md`,
  a skill, a prompt template or `mcp.json`. Otherwise they are lost.

### Maintenance
- `/skill:improve-codebase-architecture` — every 3-5 specs. Produces a report. Pick **one**
  improvement and send it through `/skill:to-spec` -> `/skill:to-tickets` -> `/skill:implement`.
- `/skill:zoom-out` — for multi-session work. Read `docs/specs/`, `docs/adr/`,
  `GLOSSARY.md` and `tickets/`, and confirm the current work still points in the
  direction the overall project needs before continuing.

## Decision table

| Situation | Do |
|---|---|
| New feature, unclear requirements | 2 -> 3 -> 4 -> 6a per ticket -> 7 -> 8 |
| New feature, large, well understood | 2 (short) -> 3 -> 4 -> 6b -> 8 |
| Small change, clear | 3 -> 6a -> 7 |
| Spec not yet sliced | 4 before 6b |
| Context window getting long mid-plan | finish 4 first; never compact between 2 and 4 |
| Refactor | 7 -> `/skill:improve-codebase-architecture` -> pick one -> 3 |
| Lost sight of the big picture | `/skill:zoom-out` |
