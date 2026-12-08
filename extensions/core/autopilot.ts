import * as path from "node:path";
import type { FsPort } from "./fs.ts";

/**
 * The Autopilot (see GLOSSARY.md, ADR 0001): on every user message it returns a
 * system-prompt section that steers the model through the Stages, or null when it
 * should stay silent this turn.
 */

export const UNSURE_QUESTION = "Start a feature for this, or just answer?";

const TRIAGE_SECTION = `## pi-code-harness Autopilot

You run the Strategic Programming Workflow for the user, so they never have to type a skill name.

### Triage (do this first, every message)
- A question, an explanation, or a trivial edit (typo, rename, one-line fix): answer or do it directly. Do not start a Feature.
- A new feature, a bug, or a change request: start a Feature and load /skill:grill-with-docs with the user's request.
- If you cannot tell which: ask exactly "${UNSURE_QUESTION}" and wait for the answer.`;

/** A repo is initialized once /harness-init has run: it has a glossary or a specs folder. */
async function isInitialized(cwd: string, fs: FsPort): Promise<boolean> {
  const found = await Promise.all(["GLOSSARY.md", "docs/specs"].map((p) => fs.exists(path.join(cwd, p))));
  return found.some(Boolean);
}

export async function autopilotTurn(input: { cwd: string; message: string; fs: FsPort }): Promise<string | null> {
  if (input.message.trimStart().startsWith("/")) return null;
  if (!(await isInitialized(input.cwd, input.fs))) return null;
  return TRIAGE_SECTION;
}
