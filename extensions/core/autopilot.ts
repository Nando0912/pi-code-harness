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
  if ((await readToggle(input.cwd, input.fs)).on === false) return null;
  return TRIAGE_SECTION;
}

/** Per-repo, personal settings file (gitignored by /harness-init). */
export const TOGGLE_FILE = ".pi/harness.json";

type Toggle = { on: boolean; config: Record<string, unknown> } | { on: null; error: string };

/** A missing file or key means on. Invalid JSON is reported as an error, never guessed. */
async function readToggle(cwd: string, fs: FsPort): Promise<Toggle> {
  const text = await fs.readText(path.join(cwd, TOGGLE_FILE));
  if (text === null) return { on: true, config: {} };
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    const config = parsed as Record<string, unknown>;
    return { on: config.autopilot !== false, config };
  } catch {
    return { on: null, error: `${TOGGLE_FILE} is not valid JSON; left untouched. Fix it, then try again` };
  }
}

/** /harness-autopilot on|off: keeps every other key in the settings file. */
export async function setAutopilot(input: { cwd: string; fs: FsPort; on: boolean }): Promise<{ ok: true } | { ok: false; error: string }> {
  const toggle = await readToggle(input.cwd, input.fs);
  if (toggle.on === null) return { ok: false, error: toggle.error };
  const config = { ...toggle.config };
  if (input.on) delete config.autopilot;
  else config.autopilot = false;
  await input.fs.writeText(path.join(input.cwd, TOGGLE_FILE), `${JSON.stringify(config, null, 2)}\n`);
  return { ok: true };
}

/** /harness-autopilot status: whether the Autopilot will act on the next message, and why. */
export async function autopilotStatus(input: { cwd: string; fs: FsPort }): Promise<{ on: boolean; text: string }> {
  if (!(await isInitialized(input.cwd, input.fs))) {
    return { on: false, text: "Autopilot: off (repo not initialized; run /harness-init)" };
  }
  const toggle = await readToggle(input.cwd, input.fs);
  if (toggle.on === null) return { on: true, text: `Autopilot: on (warning: ${toggle.error})` };
  if (!toggle.on) {
    return { on: false, text: `Autopilot: off (turned off in ${TOGGLE_FILE}; /harness-autopilot on to resume)` };
  }
  return { on: true, text: "Autopilot: on" };
}
