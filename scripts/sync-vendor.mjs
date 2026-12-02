#!/usr/bin/env node
// Dev-only: vendor skills from https://github.com/mattpocock/skills into skills/<name>/,
// apply Pi adaptations, and regenerate VENDOR.md and CHANGES.md. Zero dependencies (node + git).
// To bump upstream: change UPSTREAM_SHA, run `pnpm sync-vendor`, review the diff.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const UPSTREAM_URL = "https://github.com/mattpocock/skills";
const UPSTREAM_SHA = "fe3b143d813e0d9f0b22531e4e4c5f239745d643";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(ROOT, ".vendor-cache", "mattpocock-skills");

// name -> upstream path (relative to the upstream repo root)
const SKILLS = {
  "setup-matt-pocock-skills": "skills/engineering/setup-matt-pocock-skills",
  "grill-with-docs": "skills/engineering/grill-with-docs",
  "to-spec": "skills/engineering/to-spec",
  "to-tickets": "skills/engineering/to-tickets",
  tdd: "skills/engineering/tdd",
  implement: "skills/engineering/implement",
  "implement-spec": "skills/engineering/implement-spec",
  "code-review": "skills/engineering/code-review",
  retro: "skills/engineering/retro",
  "improve-codebase-architecture": "skills/engineering/improve-codebase-architecture",
  // referenced by name from the skills above
  "codebase-design": "skills/engineering/codebase-design",
  "domain-modeling": "skills/engineering/domain-modeling",
  grilling: "skills/productivity/grilling",
  "writing-for-agents": "skills/productivity/writing-for-agents",
};
const DROP = ["agents/openai.yaml"]; // OpenAI-specific metadata

const git = (args, cwd) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();

// ---------------------------------------------------------------------------
// Adaptation table. Applied per line. `expect` = exact number of matches in the
// file; a mismatch (including 0) aborts the sync so upstream drift is never silent.
// ---------------------------------------------------------------------------
const R_SLASH = "slash-command";
const R_TOOL = "skill-tool";
const R_AGENT = "subagents";
const WHY = {
  [R_SLASH]: "Pi invokes skills as /skill:<name>; a bare /<name> is not a Pi command.",
  [R_TOOL]: "Pi has no Skill tool; skills are loaded by reading their SKILL.md (or via /skill:<name>).",
  [R_AGENT]: "Pi has no built-in subagents; they come from the Agent tool of the @tintinweb/pi-subagents extension.",
};
const SLASH_NAMES = [
  "setup-matt-pocock-skills", "grill-with-docs", "improve-codebase-architecture", "implement-spec",
  "domain-modeling", "codebase-design", "to-tickets", "to-spec", "code-review", "implement", "retro", "tdd", "grilling",
].join("|");
const SLASH_RE = new RegExp(`(^|[^:\\w/.\\-])/(${SLASH_NAMES})(?![\\w-])`, "g");
const slash = (file, expect) => ({ rule: R_SLASH, file, find: SLASH_RE, replace: "$1/skill:$2", expect });
const load = (n) => `invoke the \`/skill:${n}\` skill (read its SKILL.md)`;
const Load = (n) => load(n)[0].toUpperCase() + load(n).slice(1);
const PI_SUBAGENTS = " (In Pi, subagents are spawned with the `Agent` tool from the `@tintinweb/pi-subagents` extension.)";

const E = "engineering";
const REPLACEMENTS = [
  slash(`${E}/setup-matt-pocock-skills/domain.md`, 4),
  slash(`${E}/to-spec/SKILL.md`, 1),
  slash(`${E}/to-tickets/SKILL.md`, 2),
  slash(`${E}/implement-spec/SKILL.md`, 3),
  slash(`${E}/code-review/SKILL.md`, 1),
  slash(`${E}/improve-codebase-architecture/SKILL.md`, 1),
  slash(`${E}/improve-codebase-architecture/HTML-REPORT.md`, 3),

  { rule: R_TOOL, file: `${E}/grill-with-docs/SKILL.md`, expect: 1,
    find: 'Call the Skill tool twice, for "grilling" and "domain-modeling".',
    replace: `Load two skills: ${load("grilling")}, then ${load("domain-modeling")}.` },
  { rule: R_TOOL, file: `${E}/implement/SKILL.md`, expect: 1,
    find: 'Call the Skill tool with "tdd" where possible', replace: `${Load("tdd")} where possible` },
  { rule: R_TOOL, file: `${E}/implement/SKILL.md`, expect: 1,
    find: 'Then call the Skill tool with "code-review" to review', replace: `Then ${load("code-review")} to review` },
  { rule: R_TOOL, file: `${E}/implement-spec/SKILL.md`, expect: 1,
    find: "calls the Skill tool with `tdd` to build", replace: `${load("tdd").replace(/^invoke/, "invokes")} to build` },
  { rule: R_TOOL, file: `${E}/implement-spec/SKILL.md`, expect: 1,
    find: "call the Skill tool with `code-review` on", replace: `${load("code-review")} on` },
  { rule: R_TOOL, file: `${E}/improve-codebase-architecture/SKILL.md`, expect: 1,
    find: 'Call the Skill tool with "codebase-design" for the architecture', replace: `${Load("codebase-design")} for the architecture` },
  { rule: R_TOOL, file: `${E}/improve-codebase-architecture/SKILL.md`, expect: 1,
    find: 'call the Skill tool with "grilling" to walk', replace: `${load("grilling")} to walk` },
  { rule: R_TOOL, file: `${E}/improve-codebase-architecture/SKILL.md`, expect: 1,
    find: 'call the Skill tool with "domain-modeling" to keep', replace: `${load("domain-modeling")} to keep` },
  { rule: R_TOOL, file: `${E}/improve-codebase-architecture/SKILL.md`, expect: 1,
    find: 'Call the Skill tool with "codebase-design" and use', replace: `${Load("codebase-design")} and use` },
  { rule: R_TOOL, file: `${E}/tdd/SKILL.md`, expect: 1,
    find: 'call the Skill tool with "codebase-design" for the vocabulary', replace: `${load("codebase-design")} for the vocabulary` },
  { rule: R_TOOL, file: `${E}/retro/SKILL.md`, expect: 1,
    find: "Call the Skill tool with `writing-for-agents` for", replace: `${Load("writing-for-agents")} for` },

  { rule: R_AGENT, file: `${E}/implement-spec/SKILL.md`, expect: 1,
    find: /^Start every subagent with a fresh context window\.$/, replace: `Start every subagent with a fresh context window.${PI_SUBAGENTS}` },
  { rule: R_AGENT, file: `${E}/code-review/SKILL.md`, expect: 1,
    find: /Start every sub-agent with a fresh context window\.$/, replace: `Start every sub-agent with a fresh context window.${PI_SUBAGENTS}` },
  { rule: R_AGENT, file: `${E}/codebase-design/DESIGN-IT-TWICE.md`, expect: 1,
    find: /^(When the user wants to explore alternative interfaces .*?use this parallel sub-agent pattern\.)/, replace: `$1${PI_SUBAGENTS}` },
];

// ---------------------------------------------------------------------------
function ensureUpstream() {
  mkdirSync(CACHE, { recursive: true });
  if (!existsSync(join(CACHE, ".git"))) git(["init", "-q"], CACHE);
  let head = "";
  try { head = execFileSync("git", ["rev-parse", "-q", "--verify", "HEAD"], { cwd: CACHE, encoding: "utf8", stdio: "pipe" }).trim(); } catch {}
  if (head !== UPSTREAM_SHA) {
    git(["fetch", "-q", "--depth", "1", UPSTREAM_URL, UPSTREAM_SHA], CACHE);
    git(["checkout", "-q", "-f", UPSTREAM_SHA], CACHE);
  }
  if (git(["rev-parse", "HEAD"], CACHE) !== UPSTREAM_SHA) throw new Error("upstream checkout does not match pinned SHA");
  return git(["log", "-1", "--format=%cs", UPSTREAM_SHA], CACHE);
}

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)]))
    .sort();
}

const fence = (s) => "```\n" + s.replace(/\n+$/, "") + "\n```";

function main() {
  const commitDate = ensureUpstream();
  const copied = {};
  for (const [name, src] of Object.entries(SKILLS)) {
    const from = join(CACHE, src);
    if (!existsSync(join(from, "SKILL.md"))) throw new Error(`upstream skill missing: ${src}`);
    const to = join(ROOT, "skills", name);
    rmSync(to, { recursive: true, force: true });
    cpSync(from, to, { recursive: true });
    for (const d of DROP) rmSync(join(to, d), { force: true });
    const agentsDir = join(to, "agents");
    if (existsSync(agentsDir) && readdirSync(agentsDir).length === 0) rmSync(agentsDir, { recursive: true });
    const fm = readFileSync(join(to, "SKILL.md"), "utf8").match(/^---\n[\s\S]*?^name:\s*(\S+)\s*$/m);
    if (!fm || fm[1] !== name) throw new Error(`frontmatter name mismatch in ${name}`);
    copied[name] = to;
  }

  // Apply adaptations, collecting a change log.
  const log = new Map(); // relative file -> [{rule, before, after}]
  const used = new Set();
  for (const r of REPLACEMENTS) {
    const path = join(ROOT, "skills", r.file.replace(/^(engineering|productivity)\//, ""));
    const abs = existsSync(path) ? path : null;
    if (!abs) throw new Error(`replacement target file not found: ${r.file}`);
    const lines = readFileSync(abs, "utf8").split("\n");
    let count = 0;
    const out = lines.map((line) => {
      let n = 0;
      let next;
      if (typeof r.find === "string") {
        n = line.split(r.find).length - 1;
        next = line.split(r.find).join(r.replace);
      } else {
        next = line.replace(r.find, (...m) => {
          n++;
          return r.replace.replace(/\$(\d)/g, (_, i) => m[Number(i)] ?? "");
        });
      }
      if (n > 0) {
        count += n;
        if (next !== line) {
          const key = relative(ROOT, abs);
          if (!log.has(key)) log.set(key, []);
          log.get(key).push({ rule: r.rule, before: line, after: next });
        }
      }
      return next;
    });
    if (count !== r.expect) {
      throw new Error(`replacement mismatch in ${r.file}: expected ${r.expect} match(es), found ${count} for ${String(r.find)}`);
    }
    writeFileSync(abs, out.join("\n"));
    used.add(r.rule);
  }

  // Rule tallies for CHANGES.md
  const tally = {};
  for (const r of REPLACEMENTS) tally[r.rule] = (tally[r.rule] ?? 0) + r.expect;

  // CHANGES.md
  let changes = `# Changes to vendored files

Generated by \`scripts/sync-vendor.mjs\` — do not edit by hand. Upstream: ${UPSTREAM_URL} @ \`${UPSTREAM_SHA}\`.

Every modification made to vendored skill files, per file (before → after, with the reason).

## Dropped files

${Object.keys(SKILLS).map((n) => `- \`skills/${n}/agents/openai.yaml\``).join("\n")}

Reason: OpenAI-specific metadata, not used by Pi.

## Replacement counts

${Object.entries(tally).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
`;
  for (const file of [...log.keys()].sort()) {
    changes += `\n## \`${file}\`\n`;
    for (const e of log.get(file)) {
      changes += `\n- Rule \`${e.rule}\` — ${WHY[e.rule]}\n\n  Before:\n\n  ${fence(e.before).replace(/\n/g, "\n  ")}\n\n  After:\n\n  ${fence(e.after).replace(/\n/g, "\n  ")}\n`;
    }
  }
  writeFileSync(join(ROOT, "CHANGES.md"), changes);

  // VENDOR.md
  const license = readFileSync(join(CACHE, "LICENSE"), "utf8").replace(/\n+$/, "");
  const vendor = `# Vendored third-party content

Generated by \`scripts/sync-vendor.mjs\` — do not edit by hand.

## Source

- Repository: ${UPSTREAM_URL} (MIT)
- Pinned commit: \`${UPSTREAM_SHA}\`
- Commit date: ${commitDate}

## Vendored skills

| Skill | Upstream path |
|---|---|
${Object.entries(SKILLS).map(([n, p]) => `| \`${n}\` | \`${p}\` |`).join("\n")}

\`agents/openai.yaml\` is dropped, and Pi adaptations are applied. All modifications are listed in [CHANGES.md](CHANGES.md).

## Resync

\`\`\`sh
pnpm sync-vendor
\`\`\`

To bump upstream: pick a commit (\`git ls-remote ${UPSTREAM_URL} main\`), set \`UPSTREAM_SHA\` in \`scripts/sync-vendor.mjs\`, run \`pnpm sync-vendor\`, and review the diff of \`skills/\`, \`VENDOR.md\` and \`CHANGES.md\` before committing. The script fails if an expected replacement target is no longer present upstream. It is a dev-only script and does not ship in the package.

## License of vendored content

${license}
`;
  writeFileSync(join(ROOT, "VENDOR.md"), vendor);

  console.log(`synced ${Object.keys(SKILLS).length} skills @ ${UPSTREAM_SHA.slice(0, 7)}; replacements: ${JSON.stringify(tally)}`);
}

main();
