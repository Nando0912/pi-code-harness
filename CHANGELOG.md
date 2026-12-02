# Changelog

All notable changes to `@manflo912/pi-code-harness`. Versions follow [semver](https://semver.org).

## [0.1.4] - 2026-12-02

- Startup notice when a newer version is on npm, with the `npm diff` to review and the pinned `pi install` to upgrade. Never installs anything. Disable with `PI_CODE_HARNESS_NO_UPDATE_CHECK=1`; skipped when `PI_OFFLINE` is set.
- `CHANGELOG.md` ships with the package, so Pi shows what changed after an upgrade.

## [0.1.3] - 2026-12-02

- `/harness-setup` installs the missing prerequisite extensions (`@tintinweb/pi-subagents@0.26.3`, `@juicesharp/rpiv-ask-user-question@2.16.0`) after asking, then reloads Pi. `--yes` skips the questions.

## [0.1.2] - 2026-12-02

- `/harness-init` writes pinned MCP servers: `@upstash/context7-mcp@4.9.2` and `@playwright/mcp@0.0.86`.

## [0.1.1] - 2026-12-02

- Releases are staged by GitHub Actions with npm Trusted Publishing and provenance; a maintainer approves each one with 2FA.

## [0.1.0] - 2026-12-02

- First release: vendored mattpocock skills adapted for Pi, `strategic-workflow` and `zoom-out` skills, `/workflow` prompt, `/harness-doctor` and `/harness-init`.
