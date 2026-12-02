import { homedir } from "node:os";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { formatDoctor, runDoctor } from "./core/doctor.ts";
import { nodeFs } from "./core/fs.ts";
import { formatInit, runInit } from "./core/init.ts";
import { formatSetup, runSetup } from "./core/setup.ts";

const INSTALL_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * Run `pi install <source>` with the Pi that is running now (same install, same
 * config dir), falling back to `pi` on PATH.
 */
async function piInstall(pi: ExtensionAPI, source: string): Promise<{ ok: boolean; output: string }> {
  const entry = process.argv[1];
  const attempts: [string, string[]][] = [];
  if (entry && /\.[cm]?js$/.test(entry)) attempts.push([process.execPath, [entry, "install", source]]);
  attempts.push(["pi", ["install", source]]);
  let output = "";
  for (const [command, args] of attempts) {
    try {
      const r = await pi.exec(command, args, { timeout: INSTALL_TIMEOUT_MS });
      if (r.code === 0) return { ok: true, output: r.stdout };
      output = (r.stderr || r.stdout).trim();
    } catch (error) {
      output = String(error);
    }
  }
  return { ok: false, output };
}

export default function harness(pi: ExtensionAPI): void {
  pi.registerCommand("harness-doctor", {
    description: "Check that the harness prerequisites are installed and configured",
    handler: async (_args, ctx) => {
      const checks = await runDoctor({
        cwd: ctx.cwd,
        home: homedir(),
        commands: pi.getCommands().map((c) => c.name),
        tools: pi.getAllTools().map((t) => t.name),
        fs: nodeFs,
      });
      ctx.ui.notify(formatDoctor(checks), checks.every((c) => c.ok) ? "info" : "warning");
    },
  });

  pi.registerCommand("harness-setup", {
    description: "Install the missing prerequisite Pi packages at pinned versions (asks first; --yes to skip)",
    handler: async (args, ctx) => {
      const result = await runSetup({
        tools: pi.getAllTools().map((t) => t.name),
        yes: /(^|\s)(--yes|-y)(\s|$)/.test(args ?? ""),
        runner: {
          confirm: (title, message) => ctx.ui.confirm(title, message),
          install: (source) => piInstall(pi, source),
        },
      });
      ctx.ui.notify(formatSetup(result), result.failed.length > 0 ? "error" : "info");
      if (result.reload) {
        await ctx.reload();
        return;
      }
    },
  });

  pi.registerCommand("harness-init", {
    description: "Create the missing harness scaffold (GLOSSARY.md, docs/, tickets/, AGENTS.md commands, .pi/mcp.json)",
    handler: async (_args, ctx) => {
      const result = await runInit({ cwd: ctx.cwd, fs: nodeFs });
      ctx.ui.notify(formatInit(result), result.errors.length > 0 ? "error" : "info");
    },
  });
}
