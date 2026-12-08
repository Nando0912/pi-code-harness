import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as fsp from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { nodeFs } from "../extensions/core/fs.ts";
import { autopilotStatus, autopilotTurn, setAutopilot } from "../extensions/core/autopilot.ts";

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
