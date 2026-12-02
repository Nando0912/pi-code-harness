import * as path from "node:path";
import type { FsPort } from "./fs.ts";
import { mcpAddCommand } from "./mcp.ts";
import { PREREQUISITES, installCommand } from "./setup.ts";

export const REQUIRED_SKILLS = [
  "setup-matt-pocock-skills",
  "grill-with-docs",
  "to-spec",
  "to-tickets",
  "tdd",
  "implement",
  "implement-spec",
  "code-review",
  "retro",
  "improve-codebase-architecture",
  "zoom-out",
  "strategic-workflow",
] as const;

export const SUBAGENT_TOOL = PREREQUISITES[0]!.tool;
export const ASK_TOOL = PREREQUISITES[1]!.tool;
export const BROWSER_SERVERS = ["playwright", "chrome-devtools"] as const;
/** Placeholder written by /harness-init in the AGENTS.md Commands stub. */
export const PLACEHOLDER = "<command>";

export interface Check {
  id: string;
  label: string;
  ok: boolean;
  /** Exact remedy, present on failure. */
  fix?: string;
}

export interface DoctorInput {
  cwd: string;
  home: string;
  /** Slash command names without the leading slash (skills are `skill:<name>`). */
  commands: string[];
  /** Registered tool names. */
  tools: string[];
  fs: FsPort;
}

const check = (id: string, label: string, ok: boolean, fix: string): Check =>
  ok ? { id, label, ok } : { id, label, ok, fix };

export async function mcpServerNames(file: string, fs: FsPort): Promise<string[]> {
  const text = await fs.readText(file);
  if (text === null) return [];
  try {
    const servers = (JSON.parse(text) as { mcpServers?: Record<string, unknown> }).mcpServers;
    return servers && typeof servers === "object" ? Object.keys(servers) : [];
  } catch {
    return [];
  }
}

export async function readCommandsDoc(cwd: string, fs: FsPort): Promise<string | null> {
  return (await fs.readText(path.join(cwd, "AGENTS.md"))) ?? (await fs.readText(path.join(cwd, "CLAUDE.md")));
}

/** Heuristic: lines naming test, single-file test, typecheck, lint and dev commands. */
export function hasCommands(text: string): boolean {
  const lines = text.split("\n");
  const has = (re: RegExp) => lines.some((l) => re.test(l));
  return (
    has(/\btest\b/i) &&
    has(/\btest\b.*(<file>|single|\bfile\b|\bpath\b)|(<file>|single|\bfile\b).*\btest\b/i) &&
    has(/type-?check|\btsc\b/i) &&
    has(/\blint/i) &&
    has(/\bdev\b/i)
  );
}

export async function runDoctor(input: DoctorInput): Promise<Check[]> {
  const { cwd, home, commands, tools, fs } = input;
  const missingSkills = REQUIRED_SKILLS.filter((s) => !commands.includes(`skill:${s}`));

  const names = new Set([
    ...(await mcpServerNames(path.join(cwd, ".pi", "mcp.json"), fs)),
    ...(await mcpServerNames(path.join(home, ".pi", "agent", "mcp.json"), fs)),
  ]);
  const mcpOk = names.has("context7") && BROWSER_SERVERS.some((b) => names.has(b));

  const doc = await readCommandsDoc(cwd, fs);
  const scaffold = await Promise.all(
    ["GLOSSARY.md", "docs/adr", "docs/specs", "tickets"].map((p) => fs.exists(path.join(cwd, p))),
  );

  return [
    check(
      "skills",
      "Vendored skills",
      missingSkills.length === 0,
      `Missing skills: ${missingSkills.join(", ")}. Reinstall the package: pi install npm:@manflo912/pi-code-harness`,
    ),
    check(
      "subagents",
      "Subagents (Agent tool)",
      tools.includes(SUBAGENT_TOOL),
      `Run /harness-setup, or: ${installCommand(PREREQUISITES[0]!)}`,
    ),
    check(
      "question-ui",
      "Question UI (ask_user_question; optional, grilling falls back to plain text)",
      tools.includes(ASK_TOOL),
      `Run /harness-setup, or: ${installCommand(PREREQUISITES[1]!)} (if it fails to load, also install its peer: pi install npm:@juicesharp/rpiv-i18n)`,
    ),
    check(
      "mcp",
      "MCP servers (context7 + playwright/chrome-devtools)",
      mcpOk,
      `Run /harness-init, or: ${mcpAddCommand("context7")} && ${mcpAddCommand("playwright")}`,
    ),
    check(
      "commands",
      "AGENTS.md lists test / test-single-file / typecheck / lint / dev",
      doc !== null && hasCommands(doc) && !doc.includes(PLACEHOLDER),
      doc !== null && doc.includes(PLACEHOLDER)
        ? `Replace every ${PLACEHOLDER} placeholder in the Commands section with the real command`
        : "Add a '## Commands' section to AGENTS.md (run /harness-init for a stub)",
    ),
    check("git", "Git repository", await fs.exists(path.join(cwd, ".git")), "git init"),
    check(
      "docs",
      "Docs scaffold (GLOSSARY.md, docs/adr/, docs/specs/, tickets/)",
      scaffold.every(Boolean),
      "Run /harness-init",
    ),
  ];
}

export function formatDoctor(checks: Check[]): string {
  return checks.map((c) => (c.ok ? `PASS ${c.label}` : `FAIL ${c.label}\n     fix: ${c.fix}`)).join("\n");
}
