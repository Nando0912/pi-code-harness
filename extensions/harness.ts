import { homedir } from "node:os";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { formatDoctor, runDoctor } from "./core/doctor.ts";
import { nodeFs } from "./core/fs.ts";
import { formatInit, runInit } from "./core/init.ts";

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

  pi.registerCommand("harness-init", {
    description: "Create the missing harness scaffold (GLOSSARY.md, docs/, tickets/, AGENTS.md commands, .pi/mcp.json)",
    handler: async (_args, ctx) => {
      const result = await runInit({ cwd: ctx.cwd, fs: nodeFs });
      ctx.ui.notify(formatInit(result), result.errors.length > 0 ? "error" : "info");
    },
  });
}
