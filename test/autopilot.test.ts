import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as fsp from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { nodeFs } from "../extensions/core/fs.ts";
import { autopilotTurn } from "../extensions/core/autopilot.ts";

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
