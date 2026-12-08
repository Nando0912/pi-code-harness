import * as path from "node:path";
import type { FsPort } from "./fs.ts";
import { activeFeature, readFeatures, TRACKER_CONFIG, type FeatureState, type Gate, type Stage } from "./feature.ts";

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
- A new feature, a bug, or a change request: start a Feature (see below). Its first Stage is /skill:grill-with-docs with the user's request, after a one-time setup if the repo needs it.
- If you cannot tell which: ask exactly "${UNSURE_QUESTION}" and wait for the answer.`;

const NO_FEATURE = `### No active Feature
To start one, call harness_advance with action "create" and feature set to a short lowercase slug naming the change (for example login-rate-limit), then follow the next step it returns.`;

const SETUP_FIRST =
  "This repo has no issue-tracker config yet, so a new Feature starts with /skill:setup-matt-pocock-skills (once per repo), then the grill.";

const SKILL: Record<Stage, string> = {
  setup: "/skill:setup-matt-pocock-skills",
  grill: "/skill:grill-with-docs",
  spec: "/skill:to-spec",
  tickets: "/skill:to-tickets",
  tdd: "/skill:tdd",
  implement: "/skill:implement",
  "code-review": "/skill:code-review",
};

const GATE_QUESTION: Record<Gate, string> = {
  grill: "Do we have a shared understanding?",
  spec: "Do you approve the spec?",
  tickets: "Do you approve the tickets?",
  review: "Fix them now, or mark the Feature done?",
};

/** The most recently changed Feature, done or not. */
function latestFeature(features: FeatureState[]): FeatureState | null {
  return [...features].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
}

/** What the model must do next for this Feature: run a Stage, or hold a Gate. */
export function nextStep(f: FeatureState): string {
  if (f.abandoned) return `Feature ${f.feature} was abandoned. Tell the user in one line, then wait for the next request.`;
  if (f.done) return `Feature ${f.feature} is done. Suggest /skill:retro to the user in one line, then wait for the next request.`;
  if (f.gate === "review") {
    return [
      `Gate waiting: review. Report the review findings, then ask the user exactly: "${GATE_QUESTION.review}" and wait for the reply.`,
      `- To fix them: call harness_advance with action "fix", fix the findings with /skill:implement, then complete implement and code-review again.`,
      `- To finish: call harness_advance with action "done".`,
      `If the reply is not clearly fix or done, ask the question again.`,
    ].join("\n");
  }
  if (f.gate !== null) {
    return [
      `Gate waiting: ${f.gate}. Ask the user exactly: "${GATE_QUESTION[f.gate]}" and wait for the reply.`,
      `- If the reply is "approve" or "yes": call harness_advance with action "approve", then continue with the next Stage.`,
      `- Any other reply is feedback: call harness_advance with action "rework", rework the ${f.stage} Stage with it, then complete it again.`,
    ].join("\n");
  }
  const base =
    f.stage !== "code-review"
      ? ""
      : f.startCommit
        ? ` reviewing the changes since ${f.startCommit}, the commit this Feature started from`
        : " (no start commit was recorded, because this was not a git repo when the Feature started: ask the user which changes to review)";
  return [
    `Next: run ${SKILL[f.stage]} for this Feature${base}.`,
    `When its work is finished, call harness_advance with action "complete" and stage "${f.stage}" (add link: where its output lives, when it has one).`,
  ].join("\n");
}

function featureSection(f: FeatureState): string {
  return `### Active Feature: ${f.feature} (Stage: ${f.stage})\n${nextStep(f)}\nIf the user's message clearly concerns a different Feature than ${f.feature}, ask which Feature they mean before doing anything.\nOnly if the user explicitly asks to abandon or drop ${f.feature}, call harness_advance with action "abandon"; never abandon a Feature on your own.\nOnly harness_advance changes Feature State; never edit its files directly.`;
}

/** A repo is initialized once /harness-init has run: it has a glossary or a specs folder. */
async function isInitialized(cwd: string, fs: FsPort): Promise<boolean> {
  const found = await Promise.all(["GLOSSARY.md", "docs/specs"].map((p) => fs.exists(path.join(cwd, p))));
  return found.some(Boolean);
}

export async function autopilotTurn(input: { cwd: string; message: string; fs: FsPort }): Promise<string | null> {
  if (input.message.trimStart().startsWith("/")) return null;
  if (!(await isInitialized(input.cwd, input.fs))) return null;
  if ((await readToggle(input.cwd, input.fs)).on === false) return null;
  const read = await readFeatures(input.cwd, input.fs);
  if (!read.ok) return `${TRIAGE_SECTION}\n\n### Feature State error\n${read.error}\nTell the user; do not create or advance a Feature until it is fixed.`;
  const active = activeFeature(read.features);
  if (active !== null) return `${TRIAGE_SECTION}\n\n${featureSection(active)}`;
  const configured = await input.fs.exists(path.join(input.cwd, TRACKER_CONFIG));
  const finished = latestFeature(read.features);
  const retro =
    finished?.done === true && finished.abandoned !== true
      ? `\nFeature ${finished.feature} was just finished. If you have not suggested it yet, suggest /skill:retro to the user in one line.`
      : "";
  return `${TRIAGE_SECTION}\n\n${NO_FEATURE}${configured ? "" : `\n${SETUP_FIRST}`}${retro}`;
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
  const read = await readFeatures(input.cwd, input.fs);
  if (!read.ok) return { on: true, text: `Autopilot: on (warning: ${read.error})` };
  const active = activeFeature(read.features);
  const feature = active === null ? "" : `\nActive Feature: ${active.feature} (Stage: ${active.stage}${active.gate ? `, ${active.gate} Gate waiting` : ""})`;
  return { on: true, text: `Autopilot: on${feature}` };
}
