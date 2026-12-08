import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as fsp from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { nodeFs } from "../extensions/core/fs.ts";
import { autopilotStatus, autopilotTurn, nextStep, setAutopilot } from "../extensions/core/autopilot.ts";
import { applyMove, type Move } from "../extensions/core/feature.ts";

const UNSURE = "Start a feature for this, or just answer?";

let cwd: string;
beforeEach(async () => {
  cwd = await fsp.mkdtemp(path.join(os.tmpdir(), "autopilot-test-"));
});
afterEach(async () => {
  await fsp.rm(cwd, { recursive: true, force: true });
});

const write = async (rel: string, text: string) => {
  const p = path.join(cwd, rel);
  await fsp.mkdir(path.dirname(p), { recursive: true });
  await fsp.writeFile(p, text);
};
const turn = (message: string) => autopilotTurn({ cwd, message, fs: nodeFs });

describe("autopilotTurn", () => {
  it("adds the Triage section in an initialized repo with no Features", async () => {
    await write("GLOSSARY.md", "# Glossary\n");
    const section = await turn("add rate limiting to login");
    expect(section).not.toBeNull();
    expect(section).toContain("Triage");
    expect(section).toContain(UNSURE);
    expect(section).toContain("/skill:grill-with-docs");
  });

  it("stays silent in a repo where /harness-init has not run", async () => {
    expect(await turn("add rate limiting to login")).toBeNull();
  });

  it("counts docs/specs/ alone as initialized", async () => {
    await write("docs/specs/.gitkeep", "");
    expect(await turn("add rate limiting to login")).toContain("Triage");
  });

  it("stays silent for a message that starts with /, so it runs exactly as typed", async () => {
    await write("GLOSSARY.md", "# Glossary\n");
    expect(await turn("/skill:tdd")).toBeNull();
    expect(await turn("  /workflow add login")).toBeNull();
  });
});

describe("toggle", () => {
  const read = (rel: string) => fsp.readFile(path.join(cwd, rel), "utf8");
  beforeEach(async () => {
    await write("GLOSSARY.md", "# Glossary\n");
  });

  it("off silences the Autopilot, on brings it back", async () => {
    expect(await setAutopilot({ cwd, fs: nodeFs, on: false })).toEqual({ ok: true });
    expect(JSON.parse(await read(".pi/harness.json"))).toEqual({ autopilot: false });
    expect(await turn("add login")).toBeNull();
    expect(await setAutopilot({ cwd, fs: nodeFs, on: true })).toEqual({ ok: true });
    expect(await turn("add login")).toContain("Triage");
  });

  it("keeps other keys in the settings file", async () => {
    await write(".pi/harness.json", JSON.stringify({ other: 1 }));
    await setAutopilot({ cwd, fs: nodeFs, on: false });
    expect(JSON.parse(await read(".pi/harness.json"))).toEqual({ other: 1, autopilot: false });
    await setAutopilot({ cwd, fs: nodeFs, on: true });
    expect(JSON.parse(await read(".pi/harness.json"))).toEqual({ other: 1 });
  });

  it("reports invalid JSON and leaves the file untouched", async () => {
    await write(".pi/harness.json", "{ nope");
    const r = await setAutopilot({ cwd, fs: nodeFs, on: false });
    expect(r.ok).toBe(false);
    expect(await read(".pi/harness.json")).toBe("{ nope");
    expect((await autopilotStatus({ cwd, fs: nodeFs })).text).toContain("not valid JSON");
  });

  it("status names the state and the reason", async () => {
    expect(await autopilotStatus({ cwd, fs: nodeFs })).toEqual({ on: true, text: "Autopilot: on" });
    await setAutopilot({ cwd, fs: nodeFs, on: false });
    expect(await autopilotStatus({ cwd, fs: nodeFs })).toEqual({
      on: false,
      text: "Autopilot: off (turned off in .pi/harness.json; /harness-autopilot on to resume)",
    });
    await fsp.rm(path.join(cwd, "GLOSSARY.md"));
    expect(await autopilotStatus({ cwd, fs: nodeFs })).toEqual({
      on: false,
      text: "Autopilot: off (repo not initialized; run /harness-init)",
    });
  });
});

describe("autopilotTurn with a Feature", () => {
  const move = (m: Move) => applyMove({ cwd, fs: nodeFs, move: m, now: "2026-12-08T10:00:00.000Z", headCommit: "abc1234" });
  beforeEach(async () => {
    await write("GLOSSARY.md", "# Glossary\n");
  });

  it("with no active Feature, tells the model how to start one", async () => {
    const section = await turn("add login");
    expect(section).toContain("No active Feature");
    expect(section).toContain('harness_advance with action "create"');
  });

  it("names setup as the next Stage when the tracker is not configured", async () => {
    await move({ action: "create", feature: "login" });
    const section = await turn("go on");
    expect(section).toContain("Active Feature: login");
    expect(section).toContain("/skill:setup-matt-pocock-skills");
    expect(section).toContain('action "complete" and stage "setup"');
  });

  it("names the next Stage's skill", async () => {
    await write("docs/agents/issue-tracker.md", "local\n");
    await move({ action: "create", feature: "login" });
    await move({ action: "complete", stage: "grill" });
    await move({ action: "approve" });
    const section = await turn("go on");
    expect(section).toContain("Stage: spec");
    expect(section).toContain("/skill:to-spec");
  });

  it("names the waiting Gate, its question, and how to pass or rework it", async () => {
    await write("docs/agents/issue-tracker.md", "local\n");
    await move({ action: "create", feature: "login" });
    await move({ action: "complete", stage: "grill" });
    const section = await turn("looks good");
    expect(section).toContain("Gate waiting: grill");
    expect(section).toContain("Do we have a shared understanding?");
    expect(section).toContain('"approve" or "yes"');
    expect(section).toContain('action "rework"');
  });

  it("reports corrupt Feature State instead of guessing", async () => {
    await write(".pi/harness/features/login.json", "{ broken");
    expect(await turn("go on")).toContain("login.json is not valid JSON");
  });

  it("reports Feature State of the wrong shape instead of crashing", async () => {
    for (const bad of ["null", "{}", JSON.stringify({ feature: "login", stage: "nope", done: false, updatedAt: "x" })]) {
      await write(".pi/harness/features/login.json", bad);
      expect(await turn("go on"), bad).toContain("login.json is not a valid Feature State");
    }
  });

  it("says setup runs first when the tracker is not configured and no Feature is active", async () => {
    expect(await turn("add login")).toContain("/skill:setup-matt-pocock-skills");
    await write("docs/agents/issue-tracker.md", "local\n");
    expect(await turn("add login")).not.toContain("/skill:setup-matt-pocock-skills");
  });

  it("status names the active Feature and its Stage", async () => {
    await move({ action: "create", feature: "login" });
    expect((await autopilotStatus({ cwd, fs: nodeFs })).text).toBe("Autopilot: on\nActive Feature: login (Stage: setup)");
  });
});

describe("autopilotTurn through the build and review", () => {
  const move = (m: Move) => applyMove({ cwd, fs: nodeFs, move: m, now: "2026-12-08T10:00:00.000Z", headCommit: "abc1234" });
  beforeEach(async () => {
    await write("GLOSSARY.md", "# Glossary\n");
    await write("docs/agents/issue-tracker.md", "local\n");
    await move({ action: "create", feature: "login" });
    for (const stage of ["grill", "spec", "tickets"] as const) {
      await move({ action: "complete", stage });
      await move({ action: "approve" });
    }
    await move({ action: "complete", stage: "tdd" });
    await move({ action: "complete", stage: "implement" });
  });

  it("code-review reviews from the Feature's start commit", async () => {
    const section = await turn("go on");
    expect(section).toContain("/skill:code-review");
    expect(section).toContain("abc1234");
  });

  it("the review Gate asks the exact question and names fix and done", async () => {
    await move({ action: "complete", stage: "code-review" });
    const section = await turn("go on");
    expect(section).toContain('"Fix them now, or mark the Feature done?"');
    expect(section).toContain('action "fix"');
    expect(section).toContain('action "done"');
  });

  it("done suggests /skill:retro once, in the reply to that move, and later turns don't repeat it", async () => {
    await move({ action: "complete", stage: "code-review" });
    const r = await move({ action: "done" });
    expect(r.ok && nextStep(r.state)).toContain("Suggest /skill:retro to the user in one line");
    const section = await turn("thanks");
    expect(section).toContain("No active Feature");
    expect(section).not.toContain("/skill:retro");
  });

  it("tells the model how to map a reply at the review Gate", async () => {
    await move({ action: "complete", stage: "code-review" });
    const section = await turn("yes");
    expect(section).toContain('If the reply is not clearly fix or done, ask the question again');
  });

  it("says when there is no start commit to review from", async () => {
    await fsp.rm(path.join(cwd, ".pi"), { recursive: true });
    await applyMove({ cwd, fs: nodeFs, move: { action: "create", feature: "nogit" }, now: "2026-12-08T10:00:00.000Z", headCommit: null });
    for (const stage of ["grill", "spec", "tickets"] as const) {
      await move({ action: "complete", stage });
      await move({ action: "approve" });
    }
    await move({ action: "complete", stage: "tdd" });
    await move({ action: "complete", stage: "implement" });
    expect(await turn("go on")).toContain("no start commit was recorded");
  });
});

describe("choosing the active Feature", () => {
  const feature = (name: string, updatedAt: string, done = false) =>
    write(
      `.pi/harness/features/${name}.json`,
      JSON.stringify({ feature: name, stage: "grill", gate: null, gatesPassed: [], links: {}, startCommit: null, done, updatedAt }),
    );
  beforeEach(async () => {
    await write("GLOSSARY.md", "# Glossary\n");
  });

  it("continues the most recently changed Feature that is not done", async () => {
    await feature("older", "2026-12-01T00:00:00.000Z");
    await feature("newer", "2026-12-05T00:00:00.000Z");
    await feature("finished", "2026-12-07T00:00:00.000Z", true);
    const section = await turn("go on");
    expect(section).toContain("Active Feature: newer");
    expect(section).not.toContain("Active Feature: finished");
  });

  it("tells the model to ask which Feature when the message concerns another one", async () => {
    await feature("login", "2026-12-05T00:00:00.000Z");
    expect(await turn("go on")).toContain("If the user's message clearly concerns a different Feature than login, ask which Feature they mean");
  });
});

describe("abandoning in the Autopilot section", () => {
  const move = (m: Move) => applyMove({ cwd, fs: nodeFs, move: m, now: "2026-12-08T10:00:00.000Z", headCommit: "abc1234" });
  beforeEach(async () => {
    await write("GLOSSARY.md", "# Glossary\n");
    await write("docs/agents/issue-tracker.md", "local\n");
    await move({ action: "create", feature: "dark-mode" });
  });

  it("says to abandon only when the user explicitly asks", async () => {
    expect(await turn("go on")).toContain('Only if the user explicitly asks to abandon or drop dark-mode, call harness_advance with action "abandon"');
  });

  it("does not suggest retro after an abandoned Feature", async () => {
    const r = await move({ action: "abandon" });
    expect(r.ok && nextStep(r.state)).toContain("was abandoned");
    expect(r.ok && nextStep(r.state)).not.toContain("/skill:retro");
  });
});
