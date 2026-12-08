# 07: Abandon a Feature

Spec: docs/specs/autopilot.md

**What to build:** The user can drop the active Feature at any Stage or Gate. When the user explicitly asks (for example "abandon dark-mode" or "forget this feature"), the model calls `harness_advance` with action "abandon". The Feature State is kept (not deleted) and marked abandoned, so it stops being active and a new Feature can be created. The model never abandons a Feature on its own. An abandoned Feature does not trigger the `/skill:retro` suggestion.

**Blocked by:** 05.

**Status:** done

- [x] "abandon" works at any Stage and at any Gate of the active Feature
- [x] The Feature State is kept and marked abandoned; it is no longer active
- [x] A new Feature can be created right after
- [x] Naming a Feature that is not the active one is rejected, naming the active one
- [x] "abandon" with no active Feature is rejected
- [x] The Autopilot section says to abandon only when the user explicitly asks
- [x] No `/skill:retro` suggestion after an abandoned Feature
- [x] Feature State files written before this change still load
- [x] README mentions abandoning
