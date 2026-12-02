# Strategic Programming Workflow

Agent instructions for this repo. Follow the stages in order. Do not skip a stage
or start a later stage before the earlier one's output exists on disk.
Source of truth (whiteboard): https://claude.ai/artifact/QmArZ1dkRfLip4GBVVW2fS

## Tool shed — verify before stage 1

| Requirement | How to check |
|---|---|
| mattpocock/skills installed (`npx skills add mattpocock/skills -a pi`) | `/setup-matt-pocock-skills`, `/grill-with-docs`, `/to-spec`, `/to-tickets`, `/tdd`, `/implement`, `/implement-spec`, `/code-review`, `/retro`, `/improve-codebase-architecture` exist as slash commands |
| Subagents extension (`@tintinweb/pi-subagents`) | A subagent can be spawned and returns a result; needed by `/implement-spec` and `/code-review` |
| Question UI (`rpiv-ask-user-question`) | `/grill-with-docs` asks structured questions; fall back to plain text if missing |
| MCP adapter with **Context7** and a **browser MCP** (Playwright / chrome-devtools) in `mcp.json` | Context7 answers library questions; the browser opens vendor docs, changelogs and the running app |
| `AGENTS.md` lists commands | `test`, `test <single file>`, `typecheck`, `lint`, `dev` |
| Git worktrees, worktree-safe tests | Two worktrees can run the suite concurrently: no fixed ports, per-checkout DB and temp dirs |
| Docs scaffold | `GLOSSARY.md`, `docs/adr/`, `docs/specs/`, `tickets/` (if local tracker) |

## Stage flow

```mermaid
flowchart TB
    subgraph PLAN["PLAN — one unbroken context window (never /clear or /compact between 2→4)"]
        direction LR
        S1["1 /setup-matt-pocock-skills<br/>once per repo"]
        S2["2 /grill-with-docs &lt;idea&gt;<br/>interview until no open decisions"]
        S3["3 /to-spec<br/>→ docs/specs/&lt;name&gt;.md"]
        S4["4 /to-tickets<br/>→ tracer-bullet tickets + blocking edges"]
        S1 --> S2 --> S3 --> S4
    end

    subgraph BUILD["BUILD — fresh context per ticket"]
        direction LR
        S5["5 /tdd<br/>RED: failing tests at the agreed seams"]
        S6["6 /implement (one ticket, supervised)<br/>or /implement-spec (all tickets, parallel subagents)<br/>GREEN: make them pass"]
        S7["7 /code-review<br/>standards ∥ spec fidelity"]
        S8["8 /retro<br/>land lessons in AGENTS.md / skills / mcp.json"]
        S5 --> S6 --> S7 --> S8
        S7 -. fix findings .-> S6
    end

    subgraph MAINT["MAINTENANCE"]
        direction LR
        M1["/improve-codebase-architecture<br/>every 3–5 specs, pick ONE item"]
        M2["/zoom-out<br/>multi-session: re-read specs/, adr/, GLOSSARY, tickets"]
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
│  1 /setup-matt-pocock-skills   once per repo                                 │
│  2 /grill-with-docs <idea>     interview until no open decisions  ◄──────┐   │
│  3 /to-spec                    → docs/specs/<name>.md             ◄──┐   │   │
│  4 /to-tickets                 → tracer-bullet tickets + edges       │   │   │
└──────────────┬───────────────────────────────────────────────────────┼───┼───┘
               │ tickets exist on disk                                 │   │
┌─ BUILD ── fresh context per ticket ───────────────────────────────── ┼───┼───┐
│  5 /tdd                        RED   failing tests at agreed seams   │   │   │
│  6 /implement | /implement-spec GREEN make them pass  ◄─ fix ─┐      │   │   │
│  7 /code-review                standards ∥ spec fidelity ────┘      │   │   │
│  8 /retro                      land lessons ─────────────────────────┼───┘   │
└──────────────────────────────────────────────────────────────────────┼───────┘
┌─ MAINTENANCE ────────────────────────────────────────────────────────┼───────┐
│  /improve-codebase-architecture   every 3–5 specs, pick ONE ─────────┘       │
│  /zoom-out                        multi-session direction check → stage 2    │
└──────────────────────────────────────────────────────────────────────────────┘
```

Edges, in words (authoritative if the pictures ever disagree):
- `4 → 5` only once tickets exist on disk.
- `7 → 6` repeat until `/code-review` is clean.
- `8 → 2` retro lessons land before the next grill starts.
- `/improve-codebase-architecture → 3` one chosen item re-enters at `/to-spec`.
- `/zoom-out → 2` a direction check precedes the next grill.

## Stage contracts

### 1. `/setup-matt-pocock-skills` — once per repo
- Decide: issue tracker (default **local files**), triage labels, docs directory.
- Output: the skills' config file. **Commit it.**
- Fail if: not a git repo, or the chosen tracker is not authenticated.

### 2. `/grill-with-docs <feature>` — architect interview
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

### 3. `/to-spec` — master blueprint
- Input: the stage-2 conversation (same context window).
- Behaviour: synthesise, no new interview. Propose the **test seams** explicitly.
- Human's job: check the test seams; they become the `/tdd` molds.
- Output: `docs/specs/<name>.md` (or tracker issue). **Commit it.**
- Fail if: spec contains "TBD", "TODO" or an open question -> return to stage 2.

### 4. `/to-tickets` — daily checklist
- Input: the stage-3 spec (same context window).
- Behaviour: slice **vertically** by user-visible behaviour (tracer bullets), never
  by layer. Declare `blocked-by` edges between tickets.
- Human's job: approve slices and edges.
- Output: tickets in `tickets/` or the tracker. Commit if local.
- Fail if: a ticket exceeds ~1 day of work, or edges are missing.

### 5. `/tdd` — concrete molds
- Normally invoked by `/implement`; invoke directly only to lock a seam before handoff.
- Requires: fast single-file test run, typecheck; the browser MCP if the seam is UI
  (drive the page, assert on what renders, capture console errors).
- Behaviour: red -> green -> refactor, one vertical slice at a time.
- Fail if: tests are flaky or slow. Fix the harness; never edit a test to make it pass.

### 6a. `/implement <ticket>` — one ticket, supervised
- Requires: `/tdd`, `/code-review`, Context7, typecheck.
- Rules: **one ticket per context window.** Fresh context for the next ticket.
  Never run two `/implement` sessions on the same branch.
- Output: green tests, typecheck clean, ticket closed.

### 6b. `/implement-spec <spec>` — whole spec, parallel
- Requires: subagents with parallel execution, **one git worktree per subagent**,
  one integration branch, tickets with blocking edges from stage 4, tracker access
  for every subagent, MCP tools reachable from subagents (e.g. `mcp:context7`).
- Behaviour: run the ready frontier of the ticket graph in parallel, merge onto the
  integration branch, close out with `/code-review`.
- Human's job: review the integration branch and the final review report.
- Fail if: worktrees share ports, databases or temp dirs. Fix before running.

### 7. `/code-review` — building inspector
- Requires: subagents (standards review ∥ spec-fidelity review), the stage-3 spec
  on disk, coding standards written in `AGENTS.md`.
- Output: findings list. Human triages; real issues go back through `/implement`.

### 8. `/retro` — debrief
- Output: concrete environment improvements. **Apply immediately** to `AGENTS.md`,
  a skill, a prompt template or `mcp.json`. Otherwise they are lost.

### Maintenance
- `/improve-codebase-architecture` — every 3-5 specs. Produces a report. Pick **one**
  improvement and send it through `/to-spec` -> `/to-tickets` -> `/implement`.
- `/zoom-out` — for multi-session work. Read `docs/specs/`, `docs/adr/`,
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
| Refactor | 7 -> `/improve-codebase-architecture` -> pick one -> 3 |
| Lost sight of the big picture | `/zoom-out` |
