import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { autopilotStatus, autopilotTurn, setAutopilot } from "./core/autopilot.ts";
import { formatDoctor, runDoctor } from "./core/doctor.ts";
import { nodeFs } from "./core/fs.ts";
import { formatInit, runInit } from "./core/init.ts";
import { formatSetup, runSetup } from "./core/setup.ts";
import { checkForUpdate, formatUpdateNotice, latestVersionUrl } from "./core/update.ts";

const UPDATE_CHECK_TIMEOUT_MS = 2000;

/** Name and version of this package, read from its own package.json. */
function ownPackage(): { name: string; version: string } | null {
  try {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      name?: unknown;
      version?: unknown;
    };
    return typeof pkg.name === "string" && typeof pkg.version === "string" ? { name: pkg.name, version: pkg.version } : null;
  } catch {
    return null;
  }
}

async function fetchLatestVersion(pkg: string): Promise<string | null> {
  const res = await fetch(latestVersionUrl(pkg), { signal: AbortSignal.timeout(UPDATE_CHECK_TIMEOUT_MS) });
  if (!res.ok) return null;
  const body = (await res.json()) as { version?: unknown };
  return typeof body.version === "string" ? body.version : null;
}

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

/** System-prompt section key (an XML tag name) that carries the Autopilot section. */
const AUTOPILOT_SECTION = "pi-code-harness-autopilot";

export default function harness(pi: ExtensionAPI): void {
  // The raw text of the latest user input, before /skill: and template expansion,
  // so the Autopilot can tell a typed `/` command from free text.
  let lastRawInput: string | null = null;
  pi.on("input", (event) => {
    lastRawInput = event.text;
  });

  pi.on("before_agent_start", async (event, ctx) => {
    if (event.messageType !== "user") return;
    const message = lastRawInput ?? event.prompt ?? "";
    lastRawInput = null;
    const section = await autopilotTurn({ cwd: ctx.cwd, message, fs: nodeFs });
    const sections = event.systemPromptOptions.sections;
    if (section === null) delete sections[AUTOPILOT_SECTION];
    else sections[AUTOPILOT_SECTION] = section;
  });

  pi.on("session_start", (event, ctx) => {
    if (event.reason !== "startup") return;
    const self = ownPackage();
    if (self === null) return;
    // Fire and forget: never delay startup; failures stay silent.
    void checkForUpdate({
      installed: self.version,
      env: process.env,
      fetchLatest: () => fetchLatestVersion(self.name),
    }).then((latest) => {
      if (latest !== null) ctx.ui.notify(formatUpdateNotice(self.name, self.version, latest), "info");
    });
  });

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
    description: "Create the missing harness scaffold (GLOSSARY.md, docs/, tickets/, AGENTS.md commands, .pi/mcp.json, .gitignore)",
    handler: async (_args, ctx) => {
      const result = await runInit({ cwd: ctx.cwd, fs: nodeFs });
      ctx.ui.notify(formatInit(result), result.errors.length > 0 ? "error" : "info");
    },
  });

  pi.registerCommand("harness-autopilot", {
    description: "Turn the Autopilot on or off for this repo, or show its status: on | off | status",
    handler: async (args, ctx) => {
      const action = (args ?? "").trim() || "status";
      if (action === "on" || action === "off") {
        const r = await setAutopilot({ cwd: ctx.cwd, fs: nodeFs, on: action === "on" });
        if (!r.ok) {
          ctx.ui.notify(r.error, "error");
          return;
        }
      } else if (action !== "status") {
        ctx.ui.notify("Usage: /harness-autopilot on | off | status", "warning");
        return;
      }
      ctx.ui.notify((await autopilotStatus({ cwd: ctx.cwd, fs: nodeFs })).text, "info");
    },
  });
}
