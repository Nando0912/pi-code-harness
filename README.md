# pi-code-harness

[![npm](https://img.shields.io/npm/v/@manflo912/pi-code-harness)](https://www.npmjs.com/package/@manflo912/pi-code-harness)
[![npm provenance](https://img.shields.io/badge/npm-provenance-2ea44f?logo=npm)](https://www.npmjs.com/package/@manflo912/pi-code-harness#provenance)

A [Pi](https://github.com/earendil-works/pi) package that installs the **Strategic Programming Workflow**:
plan in one unbroken context (grill → spec → tickets), then build each ticket in a fresh context
(TDD → implement → review → retro).

It ships text and one small extension only: zero runtime dependencies.

## Install

```bash
pi install npm:@manflo912/pi-code-harness@0.1.4
```

**Pin a version and review the diff before upgrading.** Skills and prompts are instructions your agent
follows, so treat an upgrade like a code change:

```bash
npm diff --diff=@manflo912/pi-code-harness@0.1.4 --diff=@manflo912/pi-code-harness@<new-version>
```

Every release is published from GitHub Actions with npm Trusted Publishing and carries a
[provenance attestation](https://docs.npmjs.com/generating-provenance-statements) linking it to the exact
commit and workflow run. Verify with `npm audit signatures`.
CI can only *stage* a release: each version stays hidden until a maintainer approves it with 2FA
([npm staged publishing](https://docs.npmjs.com/staged-publishing)), so a compromised workflow cannot ship on its own.

### Updates

Pinned installs never change on their own. When a newer version is on npm, Pi shows a notice at startup
with the `npm diff` command to review it and the pinned `pi install` command to upgrade. The check only reads
the public npm registry, never installs anything, and is skipped when `PI_OFFLINE` is set.
Silence it with `PI_CODE_HARNESS_NO_UPDATE_CHECK=1`. After an upgrade, Pi shows the new entries of
[CHANGELOG.md](CHANGELOG.md).

### Install from git (fallback)

```bash
pi install git:github.com/Nando0912/pi-code-harness@v0.1.4
```

Pin a tag; an unpinned git source follows the default branch.

### Prerequisites

Two extensions are not bundled, by design (zero runtime dependencies). Run `/harness-setup` inside Pi:
it installs the missing ones at pinned versions, asking before each (`/harness-setup --yes` skips the
questions), then reloads Pi. They stay separate Pi packages, so they upgrade on their own.

| Package | Gives you |
|---|---|
| `npm:@tintinweb/pi-subagents@0.26.3` | `Agent` tool: `/skill:implement-spec`, `/skill:code-review` |
| `npm:@juicesharp/rpiv-ask-user-question@2.16.0` | `ask_user_question` tool: structured grilling (optional) |

Prefer to do it by hand? `pi install` each source in the table.

MCP uses Pi's built-in support (`.pi/mcp.json` or `~/.pi/agent/mcp.json`). `/harness-init` adds
Context7 and Playwright entries for you, pinned to `@upstash/context7-mcp@4.9.2` and
`@playwright/mcp@0.0.86` (see `extensions/core/mcp.ts`). Existing entries are never changed.

## Commands

The harness adds four commands. The `/skill:` stages do the building; these prepare the project and
check it.

### `/harness-setup`: install the tools (once per machine)

Installs the two prerequisite extensions the package does not bundle:

- `pi-subagents`: the `Agent` tool, used by `/skill:implement-spec` and `/skill:code-review`.
- `rpiv-ask-user-question`: structured questions while grilling (optional).

It asks before each install, uses pinned versions, then reloads Pi. `--yes` skips the questions.
Run it right after installing the harness.

### `/harness-init`: prepare the project (once per repo)

Creates only what is missing and never overwrites a file:

- `GLOSSARY.md`, `docs/adr/`, `docs/specs/`, `tickets/`: where the PLAN stages write their output.
- `AGENTS.md` with a `## Commands` stub, so the agent knows how to run your tests, typecheck, lint and dev
  server. It only adds the stub to an existing `AGENTS.md`, and leaves a `CLAUDE.md`-only repo alone.
- `.pi/mcp.json` with Context7 (library docs) and Playwright (browser) at pinned versions.
- A `.pi/harness.json` line in `.gitignore`: your personal Autopilot on/off choice stays out of git.

Running it again changes nothing. Run it the first time you use the workflow in a repo, then replace every
`<command>` placeholder in `AGENTS.md` with your real commands.

### `/harness-doctor`: check the setup (any time)

Checks the workflow's tool shed. Each item gets PASS or FAIL, and every FAIL prints its exact fix:

- the vendored skills are loaded
- the subagents extension and the question UI are installed
- the Context7 and browser MCP servers are configured
- `AGENTS.md` lists real commands (a `<command>` placeholder fails)
- the folder is a git repo
- the docs folders exist

It only reads, never changes anything. Run it after `/harness-init` until everything passes, and whenever
something seems off.

### `/workflow`: where am I, and what's next? (any time)

Loads the `strategic-workflow` skill, looks at what is on disk (specs in `docs/specs/`, open tickets in
`tickets/`, `git status`), tells you which stage you are at, and gives you the single next command to run.
`/workflow <feature idea>` points you to `/skill:grill-with-docs <feature idea>`. Use it when you start a
session, come back after a break, or are unsure which stage you are in.

### First session

```text
/harness-setup                  # 1. tools (once per machine)
/harness-init                   # 2. scaffold the repo (once per repo)
                                #    then replace each <command> in AGENTS.md with your real command
/harness-doctor                 # 3. everything PASS?
/workflow add user login        # 4. → /skill:grill-with-docs add user login
```

From there, follow the stages below: grill → `/skill:to-spec` → `/skill:to-tickets` → `/skill:implement`
per ticket → `/skill:code-review` → `/skill:retro`.

### Autopilot

In a repo where `/harness-init` has run, you don't have to type the stages. On every message the Autopilot
triages first: questions, explanations and trivial edits are answered directly; a feature, a bug or a change
request starts the workflow at `/skill:grill-with-docs`. When it can't tell, it asks "Start a feature for
this, or just answer?". A message that starts with `/` (for example `/skill:tdd`) runs exactly as typed,
without the Autopilot.

Each piece of work is a Feature. The Autopilot records where it stands in `.pi/harness/features/<feature>.json`
(commit it, so your team sees it too) and stops at each Gate for your approval: end of grill, the spec, and
the tickets. Reply "approve" or "yes" to move on; anything else is feedback and that stage is reworked.
After the tickets, tdd, implement and code-review run without stopping; the review covers everything since
the commit the Feature started from. Then it asks "Fix them now, or mark the Feature done?": fixing goes back
through implement and reviews again; done closes the Feature and suggests `/skill:retro`.
Only one Feature is active at a time: the Autopilot continues the most recently changed one that isn't done,
and asks which Feature you mean when your message is about another one. Changed your mind? Say "abandon this Feature":
it is kept in `.pi/harness/features/` marked as abandoned, and you can start a new one. The
model can only change Feature State through the `harness_advance` tool, which rejects skipping a stage or Gate.

`/harness-autopilot off` turns it off for this repo, `/harness-autopilot on` turns it back on, and
`/harness-autopilot status` (or no argument) says whether it is on and why. The choice is stored in
`.pi/harness.json`, which `/harness-init` keeps out of git.

## Stages

Pi invokes skills as `/skill:<name>`.

| # | Command | Output |
|---|---|---|
| 1 | `/skill:setup-matt-pocock-skills` | issue tracker + docs config (once per repo) |
| 2 | `/skill:grill-with-docs <idea>` | zero open decisions; GLOSSARY.md and ADRs updated |
| 3 | `/skill:to-spec` | `docs/specs/<name>.md` with explicit test seams |
| 4 | `/skill:to-tickets` | vertical-slice tickets with `blocked-by` edges |
| 5 | `/skill:tdd` | failing tests at the agreed seams |
| 6 | `/skill:implement <ticket>` or `/skill:implement-spec <spec>` | green tests, ticket closed |
| 7 | `/skill:code-review` | findings: standards ∥ spec fidelity |
| 8 | `/skill:retro` | lessons landed in AGENTS.md, skills or mcp.json |
| – | `/skill:improve-codebase-architecture` | every 3–5 specs, pick one item |
| – | `/skill:zoom-out` | multi-session direction check |

Stages 2–4 must share one context window: never `/compact` or clear between them.
The full contract lives in the `strategic-workflow` skill.

## Already have mattpocock/skills installed?

Pi keeps the first skill it finds for a given name and warns about the rest. To use your own copies,
filter this package's skills in `settings.json`:

```json
{
  "packages": [
    { "source": "npm:@manflo912/pi-code-harness@0.1.4", "skills": ["skills/strategic-workflow", "skills/zoom-out"] }
  ]
}
```

## What's inside

- `skills/`: skills vendored from [mattpocock/skills](https://github.com/mattpocock/skills) (MIT), adapted for Pi,
  plus `strategic-workflow` and `zoom-out`. See [VENDOR.md](VENDOR.md) for the pinned source and license, and
  [CHANGES.md](CHANGES.md) for every edit made to the vendored files.
- `prompts/workflow.md`: the `/workflow` prompt.
- `extensions/`: `/harness-setup`, `/harness-doctor` and `/harness-init`. Node built-ins only.

## License

MIT. Vendored skills keep their upstream MIT license (see VENDOR.md).
