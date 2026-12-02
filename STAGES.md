# Implementation stages

Tracks the build of `pi-code-harness` from an empty folder to the first npm publish.
Branch: `feat/harness` · Repo: `Nando0912/pi-code-harness` (private until stage 7)

| Stage | Status | Commits |
|---|---|---|
| 0. Bootstrap | ✅ Done | `bbabe5f` |
| 1. Package skeleton | ✅ Done | `6ad1274` |
| 2. Parallel units (A, B, C) | ✅ Done | `24b8cd2`, `7cfbdba`, `099ded9` |
| 3. Integration check | ✅ Done | `b43456d`, `23a2432` |
| 4. CI and release workflows | ✅ Done | `a566a66`, `23a2432` |
| 5. README | ✅ Done | `683393a` |
| 6. Pack review | ✅ Done | `6fe9065` |
| 7. First publish | ✅ Done | `db9e0d8`, `2b3a42f`, tag `v0.1.1` |

## 0. Bootstrap
- [x] `git init` on `main`, `.gitignore`, `WORKFLOW.md`, ODD feature doc
- [x] Create the private GitHub repo and push
- [x] Create branch `feat/harness`

## 1. Package skeleton
- [x] `package.json`: `pi` manifest, `files` allow-list, `publishConfig.access: public`, zero runtime deps
- [x] `tsconfig.json`, `vitest.config.ts`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` (protobufjs build script denied)
- [x] `LICENSE` (MIT)

## 2. Parallel units
- [x] **A. Extension:** `/harness-doctor` and `/harness-init`, ports and adapters, written test-first
- [x] **B. Vendoring:** 14 mattpocock skills pinned at `fe3b143`, adapted for Pi; `VENDOR.md`, `CHANGES.md`, `scripts/sync-vendor.mjs`
- [x] **C. Own content:** `zoom-out`, `strategic-workflow`, `/workflow` prompt

## 3. Integration check
- [x] Full test suite and typecheck
- [x] Live smoke test via `pi --mode rpc`, against the working tree, the packed tarball, and the git source at a commit SHA
- [x] Fix: the doctor passed `AGENTS.md` while it still held `<command>` placeholders
- [x] Fix: vendor `writing-for-agents`, which `retro` references
- [x] Fix: mark the question UI check as optional

## 4. CI and release workflows
- [x] `ci.yml`: install, typecheck, test, check the tarball against the allow-list
- [x] `release.yml`: on a `v*` tag, publish with OIDC Trusted Publishing and `--provenance`; actions pinned by SHA; no tokens
- [x] CI green on GitHub

## 5. README
- [x] Install command, plus "pin a version and review the diff before upgrading"
- [x] Provenance badge
- [x] Git install fallback
- [x] Prerequisites, skill filter snippet (verified), stage table

## 6. Pack review
- [x] `pnpm pack`: 39 files, 52K, no dependencies
- [x] Tarball listing shown to the owner

## 7. First publish (owner)
- [x] Confirm the npm scope: `@manflo912`
- [x] Create the npm account `manflo912` and enable 2FA
- [x] Merge `feat/harness` into `main`
- [x] Make the GitHub repo public (provenance needs it)
- [x] Bootstrap the first publish by hand (npm can only add a Trusted Publisher to an existing package):
      `npm login` → `pnpm publish --access public` (0.1.0) → `npm logout` (revokes the session token)
      Done: 0.1.0 went through npm staged publishing (placeholder `0.0.0-stage`), approved with 2FA, verified with `pi install npm:@manflo912/pi-code-harness@0.1.0`.
- [x] On npmjs.com, add the Trusted Publisher: repo `Nando0912/pi-code-harness`, workflow `release.yml`, both "Allow" boxes unchecked (stage-only)
- [x] In the package settings, set publishing access to "require 2FA and disallow tokens"
- [x] Within 2 days: bump to 0.1.1, tag `v0.1.1` and push it; CI stages it with provenance (`pnpm stage publish`)
      Done: release run 46980312640, staged with id `64dc49c7-407a-475e-960f-421a8ab3c43d`, provenance signed.
- [x] Approve the staged 0.1.1 with 2FA on npmjs.com
- [x] Verify `pi install npm:@manflo912/pi-code-harness@0.1.1`
- [x] Verify `pi install git:github.com/Nando0912/pi-code-harness@v0.1.1`
- [x] Optional: pin the MCP server versions that `/harness-init` writes: context7 4.9.2, playwright 0.0.86 (branch `feat/pin-mcp`)

## Releases

| Version | Date | Change | Release run | Status |
|---|---|---|---|---|
| 0.1.0 | 2026-12-02 | First publish (manual bootstrap) | n/a | ✅ Live |
| 0.1.1 | 2026-12-02 | Staged releases via trusted publishing | 46980312640 | ✅ Live, provenance |
| 0.1.2 | 2026-12-02 | Pin MCP server versions | 46981601232 | ✅ Live, provenance |
| 0.1.3 | 2026-12-02 | `/harness-setup` installs pinned prerequisites | 46984035488 | ✅ Live, provenance |
| 0.1.4 | 2026-12-02 | Startup update notice; ship CHANGELOG.md | 46985974562 | ⏳ Staged (`60f5467e-e909-4103-9ad7-ef70501a666f`), awaiting approval |
