import * as path from "node:path";
import type { FsPort } from "./fs.ts";
import { TOGGLE_FILE } from "./autopilot.ts";
import { mcpServerEntry } from "./mcp.ts";

export interface InitResult {
  created: string[];
  skipped: string[];
  errors: string[];
}

const GLOSSARY = `# Glossary

Shared domain language. Use these terms exactly in code, specs and tickets.

| Term | Definition | Avoid |
|------|------------|-------|
|      |            |       |
`;

const COMMANDS_STUB = `## Commands

- test: \`<command>\`
- test <file>: \`<command> <path>\`
- typecheck: \`<command>\`
- lint: \`<command>\`
- dev: \`<command>\`
`;

const MCP_DEFAULTS: Record<string, unknown> = {
  context7: mcpServerEntry("context7"),
  playwright: mcpServerEntry("playwright"),
};

export async function runInit(input: { cwd: string; fs: FsPort }): Promise<InitResult> {
  const { cwd, fs } = input;
  const r: InitResult = { created: [], skipped: [], errors: [] };
  const at = (rel: string) => path.join(cwd, rel);

  const createIfMissing = async (rel: string, content: string) => {
    if (await fs.exists(at(rel))) r.skipped.push(rel);
    else {
      await fs.writeText(at(rel), content);
      r.created.push(rel);
    }
  };

  await createIfMissing("GLOSSARY.md", GLOSSARY);
  for (const keep of ["docs/adr/.gitkeep", "docs/specs/.gitkeep", "tickets/.gitkeep"]) await createIfMissing(keep, "");

  const agents = await fs.readText(at("AGENTS.md"));
  if (agents === null) {
    if (await fs.exists(at("CLAUDE.md"))) r.skipped.push("AGENTS.md (CLAUDE.md exists; add a Commands section there yourself)");
    else {
      await fs.writeText(at("AGENTS.md"), `# AGENTS.md\n\n${COMMANDS_STUB}`);
      r.created.push("AGENTS.md");
    }
  } else if (/^##\s+Commands\b/im.test(agents)) {
    r.skipped.push("AGENTS.md (Commands section present)");
  } else {
    await fs.writeText(at("AGENTS.md"), `${agents.replace(/\n*$/, "\n")}\n${COMMANDS_STUB}`);
    r.created.push("AGENTS.md (appended Commands)");
  }

  await mergeMcp(at(".pi/mcp.json"), fs, r);
  await ignoreToggle(at(".gitignore"), fs, r);
  return r;
}

async function mergeMcp(file: string, fs: FsPort, r: InitResult): Promise<void> {
  const label = ".pi/mcp.json";
  const text = await fs.readText(file);
  let config: Record<string, unknown> = {};
  if (text !== null) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
      config = parsed as Record<string, unknown>;
    } catch {
      r.errors.push(`${label} is not valid JSON; left untouched. Fix it, then re-run /harness-init`);
      return;
    }
  }
  const existing = config.mcpServers;
  if (existing !== undefined && (existing === null || typeof existing !== "object" || Array.isArray(existing))) {
    r.errors.push(`${label}: "mcpServers" is not an object; left untouched`);
    return;
  }
  const servers = { ...((existing as Record<string, unknown> | undefined) ?? {}) };
  const added = Object.keys(MCP_DEFAULTS).filter((name) => !(name in servers));
  if (added.length === 0) {
    r.skipped.push(`${label} (context7, playwright present)`);
    return;
  }
  for (const name of added) servers[name] = MCP_DEFAULTS[name];
  await fs.writeText(file, `${JSON.stringify({ ...config, mcpServers: servers }, null, 2)}\n`);
  r.created.push(`${label} (added ${added.join(", ")})`);
}

/** The Autopilot on/off choice is personal, so it stays out of git. */
async function ignoreToggle(file: string, fs: FsPort, r: InitResult): Promise<void> {
  const text = (await fs.readText(file)) ?? "";
  if (text.split(/\r?\n/).some((line) => line.trim() === TOGGLE_FILE)) {
    r.skipped.push(`.gitignore (${TOGGLE_FILE} present)`);
    return;
  }
  const prefix = text === "" ? "" : text.replace(/\n*$/, "\n");
  await fs.writeText(file, `${prefix}${TOGGLE_FILE}\n`);
  r.created.push(`.gitignore (added ${TOGGLE_FILE})`);
}

export function formatInit(r: InitResult): string {
  return [
    ...r.created.map((c) => `created ${c}`),
    ...r.skipped.map((s) => `skipped ${s}`),
    ...r.errors.map((e) => `error   ${e}`),
  ].join("\n");
}
