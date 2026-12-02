# pi-code-harness

Objective: ship WORKFLOW.md as an installable Pi package `@<scope>/pi-code-harness`.
Branch: `feat/harness` (private GitHub repo). Delivery: ask-on-risk. Test runner: vitest.

## Specs

- S1: "I would like to make a pi-code-harness as a package example (pi install pnpm:<name>)" — installable with `pi install npm:@<scope>/pi-code-harness` (no `pnpm:` source exists in Pi).
- S2: Package contains the workflow from WORKFLOW.md: vendored mattpocock skills (Pi-adapted), own `zoom-out` and `strategic-workflow` skills, prompts, and a zero-dep extension with `/harness-doctor` and `/harness-init`.
- S3: "Zero runtime dependencies. If the extension truly needs one, justify it to me first and pin the exact version."
- S4: "package.json: "publishConfig": {"access": "public"}, explicit "files" list (skills/, prompts/, extension entry, README, LICENSE, VENDOR.md, CHANGES.md) — nothing else ships."
- S5: "Publishing only via GitHub Actions with npm Trusted Publishing (OIDC) and --provenance. No npm tokens in repo, CI secrets, or on my machine. Set up the workflow file; I will configure the npm side."
- S6: "Add to README: install command, "pin a version and review the diff before upgrading", and the provenance badge."
- S7: "Run `pnpm pack` and show me the tarball contents before the first publish."
- S8: "Also make the repo installable directly from git as a fallback (document the pi install command for that)."
- S9: "add to create a private github project of the repo. so you can commit each stage of the implementation."

## Tasks

- [x] T0 (S9) bootstrap repo + private GitHub — inline
- [x] T1 (S1,S3,S4) package skeleton — inline
- [x] T2A (S2) extension doctor/init, TDD — delegated (parallel unit)
- [x] T2B (S2) vendor mattpocock skills — delegated (parallel unit)
- [x] T2C (S2) zoom-out, strategic-workflow, /workflow prompt — delegated (parallel unit)
- [x] T3 (S1,S2) integration check — inline
- [x] T4 (S5) CI + release workflows — inline
- [x] T5 (S6,S8) README — inline
- [x] T6 (S7) pack review, stop for user — inline

## Log

- L1 (2026-12-02): "I would like to make a pi-code-harness as a package example (pi install pnpm:<name>), you can find the workflow @WORKFLOW.md , ask me any questions if something is not clear or something that you thik that could improve"
- L2: Scope = bundled → resolved to "vendor text only" because of zero-deps rule. Name scoped `@<my-scope>/pi-code-harness`, publish with pnpm.
- L3: "add to create a private github project of the repo. so you can commit each stage of the implementation. Also, you can use subagents to handle tasks in parallel. Also, add each stage of the implementation until reaching the final goal"
- L4: Provenance needs a public repo: private during dev, user flips public before first publish.
- L5: Stage 2 units committed (A 24b8cd2, B 7cfbdba, C 099ded9). Added `writing-for-agents` to vendor list (retro references it). Upstream pin fe3b143.
- L6: Live smoke test via `pi --mode rpc` with isolated PI_CODING_AGENT_DIR: all 14 skills + /harness-doctor, /harness-init, /workflow registered; init idempotent; doctor flagged missing prerequisites. Found + fixed: doctor passed commands check on `<command>` placeholders.
- L7: CI green (run 46927138611). pnpm pack: 39 files, 52K, no dependencies. Stopped for user review before stage 7 (publish).
