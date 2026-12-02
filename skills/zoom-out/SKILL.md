---
name: zoom-out
description: Multi-session direction check. Read specs, ADRs, glossary, tickets and recent git log, report where the project stands, flag drift, recommend the next stage. Read-only. Use when resuming work, when lost in the big picture, or before the next grill.
---

# Zoom out

Read-only direction check. Never edit, create or delete files.

## Steps

1. Read `docs/specs/*.md`. List each spec and its goal.
2. Read `docs/adr/*`. Note each decision and its date.
3. Read `GLOSSARY.md`. Note the defined terms.
4. Read `tickets/`. For each ticket record: open or closed, `blocked-by` edges.
5. Run `git log --oneline -30` and `git status --short`.
6. Map: for each spec, count tickets open / closed / blocked. Match recent commits to specs or tickets.
7. Flag drift:
   - Work (commits, changed files) not traceable to a spec or ticket.
   - ADRs contradicted by the code or by newer specs.
   - Glossary terms used inconsistently in specs, tickets or code.
   - Tickets blocked on closed or missing tickets.
   - Specs with no tickets, or tickets with no spec.
8. Recommend the next stage:
   - Drift or unresolved decisions: `/skill:grill-with-docs <topic>`.
   - Spec without tickets: `/skill:to-tickets`.
   - Ready ticket (open, all blockers closed): `/skill:implement <ticket>`.
   - Everything closed: `/skill:retro` or `/skill:improve-codebase-architecture`.

## Output

```
Status: <one line>
Specs: <name: open/closed/blocked counts>
Drift:
- <finding> (<file or commit>)
Next: <single command>
Why: <one line>
```

If a directory is missing, say so and recommend `/harness-init`.
