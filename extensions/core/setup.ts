/**
 * Prerequisite Pi packages the harness relies on but does not bundle (zero runtime
 * dependencies). /harness-setup installs the missing ones at these pinned versions;
 * /harness-doctor recommends them. Bump deliberately, after reviewing the diff.
 */
export interface Prerequisite {
  /** Tool the package registers; its presence means the package is installed. */
  tool: string;
  /** Exact, pinned `pi install` source. */
  source: string;
  /** Why the harness needs it. */
  purpose: string;
}

export const PREREQUISITES: readonly Prerequisite[] = [
  {
    tool: "Agent",
    source: "npm:@tintinweb/pi-subagents@0.26.3",
    purpose: "subagents for /skill:implement-spec and /skill:code-review",
  },
  {
    tool: "ask_user_question",
    source: "npm:@juicesharp/rpiv-ask-user-question@2.16.0",
    purpose: "structured questions while grilling (optional: falls back to plain text)",
  },
];

export const installCommand = (p: Prerequisite): string => `pi install ${p.source}`;

/** Side effects the setup needs, injected so the core stays testable. */
export interface SetupRunner {
  confirm(title: string, message: string): Promise<boolean>;
  install(source: string): Promise<{ ok: boolean; output: string }>;
}

export interface SetupResult {
  present: string[];
  installed: string[];
  declined: string[];
  failed: { source: string; output: string }[];
  /** True when something was installed and Pi must reload to load it. */
  reload: boolean;
}

export async function runSetup(input: {
  tools: string[];
  /** Skip the confirmation prompt (`/harness-setup --yes`). */
  yes: boolean;
  runner: SetupRunner;
}): Promise<SetupResult> {
  const result: SetupResult = { present: [], installed: [], declined: [], failed: [], reload: false };
  for (const p of PREREQUISITES) {
    if (input.tools.includes(p.tool)) {
      result.present.push(p.source);
      continue;
    }
    const ok = input.yes || (await input.runner.confirm("Install prerequisite?", `${installCommand(p)}\n${p.purpose}`));
    if (!ok) {
      result.declined.push(p.source);
      continue;
    }
    const r = await input.runner.install(p.source);
    if (r.ok) result.installed.push(p.source);
    else result.failed.push({ source: p.source, output: r.output });
  }
  result.reload = result.installed.length > 0;
  return result;
}

export function formatSetup(r: SetupResult): string {
  if (r.installed.length + r.declined.length + r.failed.length === 0) {
    return "Nothing to install: all prerequisites are present.";
  }
  const lines = [
    ...r.present.map((s) => `present   ${s}`),
    ...r.installed.map((s) => `installed ${s}`),
    ...r.declined.map((s) => `skipped   ${s} (run later: pi install ${s})`),
    ...r.failed.map((f) => `FAILED    ${f.source}\n          run manually: pi install ${f.source}\n          ${f.output.trim()}`),
  ];
  if (r.reload) lines.push("Reloading Pi to load the new extensions...");
  return lines.join("\n");
}
