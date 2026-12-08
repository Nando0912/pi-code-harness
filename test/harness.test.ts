import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as fsp from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { nodeFs } from "../extensions/core/fs.ts";
import { REQUIRED_SKILLS, runDoctor, type Check } from "../extensions/core/doctor.ts";
import { runInit } from "../extensions/core/init.ts";

let root: string;
let cwd: string;
let home: string;

beforeEach(async () => {
  root = await fsp.mkdtemp(path.join(os.tmpdir(), "harness-test-"));
  cwd = path.join(root, "proj");
  home = path.join(root, "home");
  await fsp.mkdir(cwd, { recursive: true });
  await fsp.mkdir(home, { recursive: true });
});
afterEach(async () => {
  await fsp.rm(root, { recursive: true, force: true });
});

const allSkills = REQUIRED_SKILLS.map((s) => `skill:${s}`);
const doctor = (o: { commands?: string[]; tools?: string[] } = {}) =>
  runDoctor({ cwd, home, commands: o.commands ?? allSkills, tools: o.tools ?? [], fs: nodeFs });
const byId = (checks: Check[], id: string) => checks.find((c) => c.id === id)!;
const write = async (rel: string, text: string) => {
  const p = path.join(cwd, rel);
  await fsp.mkdir(path.dirname(p), { recursive: true });
  await fsp.writeFile(p, text);
};
const exists = (rel: string) => fsp.access(path.join(cwd, rel)).then(() => true, () => false);

describe("doctor", () => {
  it("skills: passes when all registered, fails naming missing ones", async () => {
    expect(byId(await doctor(), "skills").ok).toBe(true);
    const c = byId(await doctor({ commands: allSkills.filter((s) => s !== "skill:tdd") }), "skills");
    expect(c.ok).toBe(false);
    expect(c.fix).toContain("tdd");
  });

  it("subagents: needs the Agent tool", async () => {
    expect(byId(await doctor({ tools: ["Agent"] }), "subagents").ok).toBe(true);
    const c = byId(await doctor(), "subagents");
    expect(c.ok).toBe(false);
    expect(c.fix).toContain("/harness-setup");
    expect(c.fix).toContain("pi install npm:@tintinweb/pi-subagents@0.26.3");
  });

  it("question UI: needs ask_user_question", async () => {
    expect(byId(await doctor({ tools: ["ask_user_question"] }), "question-ui").ok).toBe(true);
    const c = byId(await doctor(), "question-ui");
    expect(c.ok).toBe(false);
    expect(c.fix).toContain("pi install npm:@juicesharp/rpiv-ask-user-question@2.16.0");
    expect(c.fix).toContain("@juicesharp/rpiv-i18n");
  });

  it("mcp: fails without config, passes with project or user config", async () => {
    const c = byId(await doctor(), "mcp");
    expect(c.ok).toBe(false);
    expect(c.fix).toContain("/harness-init");
    expect(c.fix).toContain("@upstash/context7-mcp@4.9.2");
    expect(c.fix).toContain("@playwright/mcp@0.0.86");
    expect(c.fix).not.toContain("@latest");
    await write(".pi/mcp.json", JSON.stringify({ mcpServers: { context7: {}, "chrome-devtools": {} } }));
    expect(byId(await doctor(), "mcp").ok).toBe(true);
    await fsp.rm(path.join(cwd, ".pi"), { recursive: true });
    await fsp.mkdir(path.join(home, ".pi/agent"), { recursive: true });
    await fsp.writeFile(
      path.join(home, ".pi/agent/mcp.json"),
      JSON.stringify({ mcpServers: { context7: {}, playwright: {} } }),
    );
    expect(byId(await doctor(), "mcp").ok).toBe(true);
  });

  it("mcp: fails when only context7 exists or json is invalid", async () => {
    await write(".pi/mcp.json", JSON.stringify({ mcpServers: { context7: {} } }));
    expect(byId(await doctor(), "mcp").ok).toBe(false);
    await write(".pi/mcp.json", "{ nope");
    expect(byId(await doctor(), "mcp").ok).toBe(false);
  });

  it("commands: checks AGENTS.md, falls back to CLAUDE.md", async () => {
    expect(byId(await doctor(), "commands").ok).toBe(false);
    await write("CLAUDE.md", "# x\n## Commands\n- test: pnpm test\n- test <file>: pnpm test f\n- typecheck: tsc\n- lint: eslint\n- dev: vite\n");
    expect(byId(await doctor(), "commands").ok).toBe(true);
    await write("AGENTS.md", "# only prose\n");
    expect(byId(await doctor(), "commands").ok).toBe(false);
  });

  it("commands: fails while placeholders remain, naming them in the fix", async () => {
    await write("AGENTS.md", "## Commands\n- test: `pnpm test`\n- test <file>: `<command> <path>`\n- typecheck: `tsc`\n- lint: `eslint`\n- dev: `<command>`\n");
    const c = byId(await doctor(), "commands");
    expect(c.ok).toBe(false);
    expect(c.fix).toContain("<command>");
  });

  it("git: dir or worktree file", async () => {
    expect(byId(await doctor(), "git").ok).toBe(false);
    await fsp.mkdir(path.join(cwd, ".git"));
    expect(byId(await doctor(), "git").ok).toBe(true);
    await fsp.rm(path.join(cwd, ".git"), { recursive: true });
    await write(".git", "gitdir: /elsewhere");
    expect(byId(await doctor(), "git").ok).toBe(true);
  });

  it("docs scaffold: all four must exist", async () => {
    expect(byId(await doctor(), "docs").ok).toBe(false);
    await runInit({ cwd, fs: nodeFs });
    expect(byId(await doctor(), "docs").ok).toBe(true);
  });
});

describe("init", () => {
  it("creates everything on an empty dir, and doctor then passes its checks", async () => {
    const r = await runInit({ cwd, fs: nodeFs });
    expect(r.errors).toEqual([]);
    for (const f of ["GLOSSARY.md", "docs/adr/.gitkeep", "docs/specs/.gitkeep", "tickets/.gitkeep", "AGENTS.md", ".pi/mcp.json"]) {
      expect(await exists(f), f).toBe(true);
    }
    const mcp = JSON.parse(await fsp.readFile(path.join(cwd, ".pi/mcp.json"), "utf8"));
    expect(mcp.mcpServers.context7).toEqual({ command: "npx", args: ["-y", "@upstash/context7-mcp@4.9.2"] });
    expect(mcp.mcpServers.playwright).toEqual({ command: "npx", args: ["-y", "@playwright/mcp@0.0.86"] });
    await fsp.mkdir(path.join(cwd, ".git"));
    const checks = await doctor();
    for (const id of ["mcp", "docs", "git"]) expect(byId(checks, id).ok, id).toBe(true);
    // The AGENTS.md stub holds placeholders until the user fills it in.
    expect(byId(checks, "commands").ok).toBe(false);
    expect(r.created.length).toBeGreaterThan(0);
  });

  it("is idempotent: second run creates nothing", async () => {
    await runInit({ cwd, fs: nodeFs });
    const agents = await fsp.readFile(path.join(cwd, "AGENTS.md"), "utf8");
    const r = await runInit({ cwd, fs: nodeFs });
    expect(r.created).toEqual([]);
    expect(r.skipped.length).toBeGreaterThan(0);
    expect(await fsp.readFile(path.join(cwd, "AGENTS.md"), "utf8")).toBe(agents);
  });

  it("gitignores the personal Autopilot toggle once, keeping existing lines", async () => {
    await write(".gitignore", "node_modules/");
    const first = await runInit({ cwd, fs: nodeFs });
    expect(await fsp.readFile(path.join(cwd, ".gitignore"), "utf8")).toBe("node_modules/\n.pi/harness.json\n");
    expect(first.created).toContain(".gitignore (added .pi/harness.json)");
    const second = await runInit({ cwd, fs: nodeFs });
    expect(await fsp.readFile(path.join(cwd, ".gitignore"), "utf8")).toBe("node_modules/\n.pi/harness.json\n");
    expect(second.created).toEqual([]);
  });

  it("creates .gitignore with the toggle line when there is none", async () => {
    await runInit({ cwd, fs: nodeFs });
    expect(await fsp.readFile(path.join(cwd, ".gitignore"), "utf8")).toBe(".pi/harness.json\n");
  });

  it("never overwrites an existing GLOSSARY.md", async () => {
    await write("GLOSSARY.md", "mine");
    await runInit({ cwd, fs: nodeFs });
    expect(await fsp.readFile(path.join(cwd, "GLOSSARY.md"), "utf8")).toBe("mine");
  });

  it("appends a Commands stub to an AGENTS.md without one", async () => {
    await write("AGENTS.md", "# Mine\n");
    const r = await runInit({ cwd, fs: nodeFs });
    const text = await fsp.readFile(path.join(cwd, "AGENTS.md"), "utf8");
    expect(text.startsWith("# Mine\n")).toBe(true);
    expect(text).toContain("## Commands");
    expect(r.created).toContain("AGENTS.md (appended Commands)");
  });

  it("leaves an AGENTS.md that has Commands alone", async () => {
    await write("AGENTS.md", "## Commands\n- test: x\n");
    await runInit({ cwd, fs: nodeFs });
    expect(await fsp.readFile(path.join(cwd, "AGENTS.md"), "utf8")).toBe("## Commands\n- test: x\n");
  });

  it("with only CLAUDE.md: does not create AGENTS.md, reports a skip", async () => {
    await write("CLAUDE.md", "# c\n");
    const r = await runInit({ cwd, fs: nodeFs });
    expect(await exists("AGENTS.md")).toBe(false);
    expect(r.skipped.some((s) => s.includes("CLAUDE.md"))).toBe(true);
    expect(await fsp.readFile(path.join(cwd, "CLAUDE.md"), "utf8")).toBe("# c\n");
  });

  it("merges mcp.json preserving other keys and servers", async () => {
    await write(
      ".pi/mcp.json",
      JSON.stringify({ autoEnableCodemode: false, mcpServers: { mine: { url: "https://x" }, context7: { url: "https://custom" } } }),
    );
    await runInit({ cwd, fs: nodeFs });
    const mcp = JSON.parse(await fsp.readFile(path.join(cwd, ".pi/mcp.json"), "utf8"));
    expect(mcp.autoEnableCodemode).toBe(false);
    expect(mcp.mcpServers.mine).toEqual({ url: "https://x" });
    expect(mcp.mcpServers.context7).toEqual({ url: "https://custom" });
    expect(mcp.mcpServers.playwright.command).toBe("npx");
  });

  it("does not overwrite invalid mcp.json and reports an error", async () => {
    await write(".pi/mcp.json", "{ broken");
    const r = await runInit({ cwd, fs: nodeFs });
    expect(await fsp.readFile(path.join(cwd, ".pi/mcp.json"), "utf8")).toBe("{ broken");
    expect(r.errors.length).toBe(1);
    expect(await exists("GLOSSARY.md")).toBe(true);
  });
});
