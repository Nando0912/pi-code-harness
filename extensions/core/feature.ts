import * as path from "node:path";
import type { FsPort } from "./fs.ts";

/**
 * Feature State (see GLOSSARY.md, ADR 0002): the Autopilot's own record of a Feature.
 * applyMove is its only writer, so no Stage or Gate can be skipped.
 */

export const STAGES = ["setup", "grill", "spec", "tickets", "tdd", "implement", "code-review"] as const;
export type Stage = (typeof STAGES)[number];
export const GATES = ["grill", "spec", "tickets", "review"] as const;
export type Gate = (typeof GATES)[number];

export interface FeatureState {
  feature: string;
  stage: Stage;
  /** The Gate waiting for the user's approval, or null. */
  gate: Gate | null;
  gatesPassed: Gate[];
  /** Where each Stage's output lives (tracker URL or path), keyed by Stage. */
  links: Partial<Record<Stage, string>>;
  /** Commit the Feature started from; null outside a git repo. */
  startCommit: string | null;
  done: boolean;
  /** True when the user dropped the Feature before it was finished (it is also done). */
  abandoned?: boolean;
  updatedAt: string;
}

export type Move =
  | { action: "create"; feature: string }
  /** The current Stage's work is finished; `link` records where its output lives. */
  | { action: "complete"; stage: Stage; link?: string }
  /** The user approved the waiting Gate ("approve" or "yes"). */
  | { action: "approve" }
  /** The user replied with feedback at the waiting Gate: rework the current Stage. */
  | { action: "rework" }
  /** At the review Gate: fix the findings (back to implement, then review again). */
  | { action: "fix" }
  /** At the review Gate: mark the Feature done. */
  | { action: "done" }
  /** Only when the user explicitly asks: drop the active Feature (optionally naming it). */
  | { action: "abandon"; feature?: string };

export type MoveResult = { ok: true; state: FeatureState } | { ok: false; error: string };

export const FEATURES_DIR = ".pi/harness/features";
export const TRACKER_CONFIG = "docs/agents/issue-tracker.md";
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** Stage order. A Stage with a Gate waits for approval before moving on. */
const NEXT: Partial<Record<Stage, Stage>> = { setup: "grill", grill: "spec", spec: "tickets", tickets: "tdd", tdd: "implement", implement: "code-review" };
const GATE_OF: Partial<Record<Stage, Gate>> = { grill: "grill", spec: "spec", tickets: "tickets", "code-review": "review" };

const featureFile = (cwd: string, name: string) => path.join(cwd, FEATURES_DIR, `${name}.json`);

async function save(cwd: string, fs: FsPort, state: FeatureState): Promise<void> {
  await fs.writeText(featureFile(cwd, state.feature), `${JSON.stringify(state, null, 2)}\n`);
}

/** Every Feature State on disk. A file that is not valid JSON is an error, never skipped or rewritten. */
export async function readFeatures(cwd: string, fs: FsPort): Promise<{ ok: true; features: FeatureState[] } | { ok: false; error: string }> {
  const dir = path.join(cwd, FEATURES_DIR);
  const features: FeatureState[] = [];
  for (const name of (await fs.list(dir)).filter((n) => n.endsWith(".json")).sort()) {
    const text = await fs.readText(path.join(dir, name));
    let parsed: unknown;
    try {
      parsed = JSON.parse(text ?? "");
    } catch {
      return { ok: false, error: `${FEATURES_DIR}/${name} is not valid JSON; left untouched. Fix or remove it, then try again` };
    }
    if (!isFeatureState(parsed)) {
      return { ok: false, error: `${FEATURES_DIR}/${name} is not a valid Feature State; left untouched. Fix or remove it, then try again` };
    }
    features.push(parsed);
  }
  return { ok: true, features };
}

const isString = (v: unknown): v is string => typeof v === "string";
const isOneOf = <T extends string>(values: readonly T[], v: unknown): v is T => values.includes(v as T);

function isFeatureState(v: unknown): v is FeatureState {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return false;
  const f = v as Record<string, unknown>;
  return (
    isString(f.feature) &&
    isOneOf(STAGES, f.stage) &&
    (f.gate === null || isOneOf(GATES, f.gate)) &&
    Array.isArray(f.gatesPassed) &&
    f.gatesPassed.every((g) => isOneOf(GATES, g)) &&
    f.links !== null &&
    typeof f.links === "object" &&
    (f.startCommit === null || isString(f.startCommit)) &&
    typeof f.done === "boolean" &&
    (f.abandoned === undefined || typeof f.abandoned === "boolean") &&
    isString(f.updatedAt)
  );
}

/** The active Feature: the most recently changed one that is not done. */
export function activeFeature(features: FeatureState[]): FeatureState | null {
  const open = features.filter((f) => !f.done);
  open.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return open[0] ?? null;
}

export async function applyMove(input: {
  cwd: string;
  fs: FsPort;
  move: Move;
  /** ISO timestamp of this move. */
  now: string;
  /** Current HEAD commit, recorded as the start commit of a new Feature. */
  headCommit: string | null;
}): Promise<MoveResult> {
  const { cwd, fs, move, now } = input;
  const read = await readFeatures(cwd, fs);
  if (!read.ok) return read;

  if (move.action === "create") {
    if (!SLUG.test(move.feature)) {
      return { ok: false, error: `"${move.feature}" is not a valid Feature name: use a short lowercase slug like login-rate-limit` };
    }
    const active = activeFeature(read.features);
    if (active !== null) {
      return { ok: false, error: `Feature "${active.feature}" is still active: finish it (or mark it done at the review Gate) before starting another` };
    }
    if (read.features.some((f) => f.feature === move.feature)) {
      return { ok: false, error: `A Feature named "${move.feature}" already exists: pick another name` };
    }
    const configured = await fs.exists(path.join(cwd, TRACKER_CONFIG));
    const state: FeatureState = {
      feature: move.feature,
      stage: configured ? "grill" : "setup",
      gate: null,
      gatesPassed: [],
      links: {},
      startCommit: input.headCommit,
      done: false,
      updatedAt: now,
    };
    await save(cwd, fs, state);
    return { ok: true, state };
  }

  const current = activeFeature(read.features);
  if (current === null) return { ok: false, error: "No active Feature: create one first" };
  if (move.action === "abandon" && move.feature !== undefined && move.feature !== current.feature) {
    return { ok: false, error: `"${move.feature}" is not the active Feature; the active Feature is "${current.feature}"` };
  }
  const next = advance(current, move);
  if (typeof next === "string") return { ok: false, error: `Feature "${current.feature}": ${next}` };
  const state = { ...next, updatedAt: now };
  await save(cwd, fs, state);
  return { ok: true, state };
}

/** The transition table. Returns the new state, or the reason the move is not allowed now. */
function advance(s: FeatureState, move: Exclude<Move, { action: "create" }>): FeatureState | string {
  switch (move.action) {
    case "complete": {
      if (s.gate === "review") return 'the review Gate is waiting: ask the user, then "fix" or "done"';
      if (s.gate !== null) return `the ${s.gate} Gate is waiting: ask the user, then approve or rework`;
      if (move.stage !== s.stage) return `cannot complete ${move.stage}: the current Stage is ${s.stage}; complete ${s.stage} first`;
      const links = move.link ? { ...s.links, [s.stage]: move.link } : s.links;
      const gate = GATE_OF[s.stage];
      if (gate) return { ...s, links, gate };
      const stage = NEXT[s.stage];
      if (!stage) return `${s.stage} has no next Stage`;
      return { ...s, links, stage };
    }
    case "abandon":
      return { ...s, gate: null, done: true, abandoned: true };
    case "fix":
    case "done": {
      if (s.gate !== "review") return `the review Gate is not waiting: complete ${s.stage} first`;
      if (move.action === "fix") return { ...s, stage: "implement", gate: null };
      return { ...s, gate: null, gatesPassed: [...s.gatesPassed, "review"], done: true };
    }
    case "approve":
    case "rework": {
      if (s.gate === null) return `no Gate is waiting: complete ${s.stage} first`;
      if (s.gate === "review") return 'at the review Gate, use "fix" or "done"';
      if (move.action === "rework") return { ...s, gate: null };
      const stage = NEXT[s.stage];
      if (!stage) return `${s.stage} has no next Stage`;
      return { ...s, stage, gate: null, gatesPassed: [...s.gatesPassed, s.gate] };
    }
  }
}
