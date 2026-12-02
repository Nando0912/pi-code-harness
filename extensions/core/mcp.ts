/**
 * MCP servers that /harness-init writes and /harness-doctor recommends.
 * Versions are pinned: bump them deliberately and review the upstream changelog.
 */
export const MCP_PACKAGES = {
  context7: "@upstash/context7-mcp@4.9.2",
  playwright: "@playwright/mcp@0.0.86",
} as const;

export type McpServerName = keyof typeof MCP_PACKAGES;

/** `.pi/mcp.json` entry for a server: launched through npx at the pinned version. */
export function mcpServerEntry(name: McpServerName): { command: string; args: string[] } {
  return { command: "npx", args: ["-y", MCP_PACKAGES[name]] };
}

/** Equivalent `pi mcp add` command, used as the doctor's fix text. */
export function mcpAddCommand(name: McpServerName): string {
  return `pi mcp add -l ${name} -- npx -y ${MCP_PACKAGES[name]}`;
}
