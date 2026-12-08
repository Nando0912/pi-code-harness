import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as fsp from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { nodeFs } from "../extensions/core/fs.ts";
import { applyMove, type Move } from "../extensions/core/feature.ts";

const NOW = "2026-12-08T10:00:00.000Z";
const COMMIT = "abc1234";

let cwd: string;
beforeEach(async () => {
  cwd = await fsp.mkdtemp(path.join(os.tmpdir(), "feature-test-"));
  await write("GLOSSARY.md", "# Glossary\n");
});
afterEach(async () => {
  await fsp.rm(cwd, { recursive: true, force: true });
});

async function write(rel: string, text: string) {
  const p = path.join(cwd, rel);
  await fsp.mkdir(path.dirname(p), { recursive: true });
  await fsp.writeFile(p, text);
}
const stateOf = async (name: string) =>
  JSON.parse(await fsp.readFile(path.join(cwd, ".pi/harness/features", `${name}.json`), "utf8"));
const move = (m: Move, now = NOW) => applyMove({ cwd, fs: nodeFs, move: m, now, headCommit: COMMIT });
const configureTracker = () => write("docs/agents/issue-tracker.md", "local\n");

describe("creating a Feature", () => {
  it("persists slug, first Stage, start commit and timestamp; setup first when no tracker config", async () => {
    const r = await move({ action: "create", feature: "login-rate-limit" });
    expect(r.ok).toBe(true);
    expect(await stateOf("login-rate-limit")).toEqual({
      feature: "login-rate-limit",
      stage: "setup",
      gate: null,
      gatesPassed: [],
      links: {},
      startCommit: COMMIT,
      done: false,
      updatedAt: NOW,
    });
  });

  it("starts at grill when the tracker is configured", async () => {
    await configureTracker();
    await move({ action: "create", feature: "login-rate-limit" });
    expect((await stateOf("login-rate-limit")).stage).toBe("grill");
  });

  it("setup has no Gate: completing it moves straight to grill", async () => {
    await move({ action: "create", feature: "login" });
    expect((await move({ action: "complete", stage: "setup" })).ok).toBe(true);
    expect(await stateOf("login")).toMatchObject({ stage: "grill", gate: null });
  });

  it("rejects a name that is not a short slug", async () => {
    for (const bad of ["../escape", "Has Spaces", "", "a/b"]) {
      const r = await move({ action: "create", feature: bad });
      expect(r.ok, bad).toBe(false);
    }
  });
});

describe("planning Stages and Gates", () => {
  beforeEach(async () => {
    await configureTracker();
    await move({ action: "create", feature: "login" });
  });

  it("walks grill → Gate → spec → Gate → tickets → Gate, then the build starts at tdd", async () => {
    for (const [stage, link] of [["grill", undefined], ["spec", "docs/specs/login.md"], ["tickets", ".scratch/login/issues"]] as const) {
      const done = await move({ action: "complete", stage, link });
      expect(done.ok, `complete ${stage}`).toBe(true);
      expect(await stateOf("login")).toMatchObject({ stage, gate: stage });
      expect((await move({ action: "approve" })).ok, `approve ${stage}`).toBe(true);
    }
    expect(await stateOf("login")).toMatchObject({
      stage: "tdd",
      gate: null,
      gatesPassed: ["grill", "spec", "tickets"],
      links: { spec: "docs/specs/login.md", tickets: ".scratch/login/issues" },
    });
  });

  it("rework at a Gate keeps the Stage, and the Gate is asked again after it is completed again", async () => {
    await move({ action: "complete", stage: "grill" });
    expect((await move({ action: "rework" })).ok).toBe(true);
    expect(await stateOf("login")).toMatchObject({ stage: "grill", gate: null, gatesPassed: [] });
    await move({ action: "complete", stage: "grill" });
    expect(await stateOf("login")).toMatchObject({ stage: "grill", gate: "grill" });
  });
});

describe("moves that are not allowed", () => {
  beforeEach(configureTracker);
  const errorOf = async (m: Move) => {
    const r = await move(m);
    expect(r.ok).toBe(false);
    return r.ok ? "" : r.error;
  };

  it("rejects skipping a Stage, naming the Stage that comes first", async () => {
    await move({ action: "create", feature: "login" });
    expect(await errorOf({ action: "complete", stage: "spec" })).toContain("complete grill first");
    expect(await errorOf({ action: "complete", stage: "tdd" })).toContain("complete grill first");
    expect((await stateOf("login")).stage).toBe("grill");
  });

  it("rejects moving on while a Gate is waiting, and approving with no Gate waiting", async () => {
    await move({ action: "create", feature: "login" });
    expect(await errorOf({ action: "approve" })).toContain("no Gate is waiting: complete grill first");
    await move({ action: "complete", stage: "grill" });
    expect(await errorOf({ action: "complete", stage: "spec" })).toContain("the grill Gate is waiting");
  });

  it("rejects every move but create when there is no active Feature", async () => {
    expect(await errorOf({ action: "approve" })).toBe("No active Feature: create one first");
  });

  it("never overwrites an existing Feature of the same name, even a done one", async () => {
    const done = { feature: "login", stage: "code-review", gate: null, gatesPassed: [], links: {}, startCommit: null, done: true, updatedAt: NOW };
    await write(".pi/harness/features/login.json", JSON.stringify(done));
    expect(await errorOf({ action: "create", feature: "login" })).toContain("already exists");
    expect(await stateOf("login")).toEqual(done);
  });

  it("reports corrupt Feature State and leaves it untouched", async () => {
    await write(".pi/harness/features/login.json", "{ broken");
    expect(await errorOf({ action: "create", feature: "other" })).toContain("login.json is not valid JSON");
    expect(await fsp.readFile(path.join(cwd, ".pi/harness/features/login.json"), "utf8")).toBe("{ broken");
  });
});

describe("build chain and the review Gate", () => {
  beforeEach(async () => {
    await configureTracker();
    await move({ action: "create", feature: "login" });
    for (const stage of ["grill", "spec", "tickets"] as const) {
      await move({ action: "complete", stage });
      await move({ action: "approve" });
    }
  });

  it("tdd, implement and code-review advance without a Gate until the review Gate", async () => {
    await move({ action: "complete", stage: "tdd" });
    expect(await stateOf("login")).toMatchObject({ stage: "implement", gate: null });
    await move({ action: "complete", stage: "implement" });
    expect(await stateOf("login")).toMatchObject({ stage: "code-review", gate: null });
    await move({ action: "complete", stage: "code-review" });
    expect(await stateOf("login")).toMatchObject({ stage: "code-review", gate: "review", done: false });
  });

  const toReviewGate = async () => {
    for (const stage of ["tdd", "implement", "code-review"] as const) await move({ action: "complete", stage });
  };

  it('"fix" returns to implement, and a new review follows', async () => {
    await toReviewGate();
    expect((await move({ action: "fix" })).ok).toBe(true);
    expect(await stateOf("login")).toMatchObject({ stage: "implement", gate: null, done: false });
    await move({ action: "complete", stage: "implement" });
    await move({ action: "complete", stage: "code-review" });
    expect(await stateOf("login")).toMatchObject({ gate: "review" });
  });

  it('"done" closes the Feature', async () => {
    await toReviewGate();
    expect((await move({ action: "done" })).ok).toBe(true);
    expect(await stateOf("login")).toMatchObject({ done: true, gate: null, gatesPassed: ["grill", "spec", "tickets", "review"] });
  });

  it("rejects fix/done before the review Gate, and approve/rework at it", async () => {
    const r1 = await move({ action: "done" });
    expect(r1.ok).toBe(false);
    expect(r1.ok ? "" : r1.error).toContain("the review Gate is not waiting");
    await toReviewGate();
    const r2 = await move({ action: "approve" });
    expect(r2.ok ? "" : r2.error).toContain('at the review Gate, use "fix" or "done"');
    const r3 = await move({ action: "complete", stage: "code-review" });
    expect(r3.ok ? "" : r3.error).toContain('the review Gate is waiting: ask the user, then "fix" or "done"');
    expect((await stateOf("login")).gate).toBe("review");
  });
});

describe("one active Feature", () => {
  beforeEach(configureTracker);

  it("refuses to create a Feature while another is active, naming it", async () => {
    await move({ action: "create", feature: "login" });
    const r = await move({ action: "create", feature: "billing" });
    expect(r.ok).toBe(false);
    expect(r.ok ? "" : r.error).toContain('Feature "login" is still active');
  });

  it("allows a new Feature once the active one is done", async () => {
    await move({ action: "create", feature: "login" });
    for (const stage of ["grill", "spec", "tickets"] as const) {
      await move({ action: "complete", stage });
      await move({ action: "approve" });
    }
    for (const stage of ["tdd", "implement", "code-review"] as const) await move({ action: "complete", stage });
    await move({ action: "done" });
    expect((await move({ action: "create", feature: "billing" })).ok).toBe(true);
  });
});

describe("abandoning a Feature", () => {
  beforeEach(async () => {
    await configureTracker();
    await move({ action: "create", feature: "dark-mode" });
  });

  it("works at a Stage, keeps the Feature State marked abandoned, and frees the way for a new Feature", async () => {
    expect((await move({ action: "abandon" })).ok).toBe(true);
    expect(await stateOf("dark-mode")).toMatchObject({ stage: "grill", done: true, abandoned: true });
    expect((await move({ action: "create", feature: "login" })).ok).toBe(true);
  });

  it("works while a Gate is waiting", async () => {
    await move({ action: "complete", stage: "grill" });
    expect((await move({ action: "abandon" })).ok).toBe(true);
    expect(await stateOf("dark-mode")).toMatchObject({ gate: null, done: true, abandoned: true });
  });

  it("rejects naming a Feature that is not the active one", async () => {
    const r = await move({ action: "abandon", feature: "login" });
    expect(r.ok ? "" : r.error).toContain('"login" is not the active Feature; the active Feature is "dark-mode"');
    expect((await stateOf("dark-mode")).done).toBe(false);
    expect((await move({ action: "abandon", feature: "dark-mode" })).ok).toBe(true);
  });

  it("rejects abandon when no Feature is active", async () => {
    await move({ action: "abandon" });
    const r = await move({ action: "abandon" });
    expect(r.ok ? "" : r.error).toBe("No active Feature: create one first");
  });

  it("still loads and abandons Feature State written before abandon existed", async () => {
    await fsp.rm(path.join(cwd, ".pi"), { recursive: true });
    const legacy = { feature: "legacy", stage: "spec", gate: null, gatesPassed: ["grill"], links: {}, startCommit: null, done: false, updatedAt: NOW };
    await write(".pi/harness/features/legacy.json", JSON.stringify(legacy));
    expect((await move({ action: "abandon", feature: "legacy" })).ok).toBe(true);
    expect(await stateOf("legacy")).toMatchObject({ stage: "spec", done: true, abandoned: true });
  });

  it("the refusal to start a second Feature mentions abandoning", async () => {
    const r = await move({ action: "create", feature: "login" });
    expect(r.ok ? "" : r.error).toContain("abandon it");
  });
});
