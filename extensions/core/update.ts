/**
 * Startup "new version available" notice. Read-only: it asks the public npm registry
 * for the package's `latest` version and never installs anything, so pinned installs
 * stay pinned until the user upgrades on purpose.
 */

const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

/** Compare two semver strings. A prerelease ranks below its release. Throws on invalid input. */
export function compareVersions(a: string, b: string): number {
  const pa = SEMVER.exec(a);
  const pb = SEMVER.exec(b);
  if (!pa || !pb) throw new Error(`invalid version: ${pa ? b : a}`);
  for (let i = 1; i <= 3; i++) {
    const diff = Number(pa[i]) - Number(pb[i]);
    if (diff !== 0) return diff;
  }
  if (pa[4] === pb[4]) return 0;
  if (pa[4] === undefined) return 1;
  if (pb[4] === undefined) return -1;
  return pa[4] < pb[4] ? -1 : 1;
}

const isOn = (value: string | undefined): boolean =>
  value !== undefined && value !== "" && value !== "0" && value.toLowerCase() !== "false";

export async function checkForUpdate(input: {
  installed: string;
  env: Record<string, string | undefined>;
  fetchLatest: () => Promise<string | null>;
}): Promise<string | null> {
  if (isOn(input.env.PI_OFFLINE) || isOn(input.env.PI_CODE_HARNESS_NO_UPDATE_CHECK)) return null;
  try {
    const latest = await input.fetchLatest();
    if (latest === null) return null;
    return compareVersions(latest, input.installed) > 0 ? latest : null;
  } catch {
    return null;
  }
}

export const latestVersionUrl = (pkg: string): string =>
  `https://registry.npmjs.org/${pkg.replace("/", "%2f")}/latest`;

export function formatUpdateNotice(pkg: string, installed: string, latest: string): string {
  return [
    `pi-code-harness ${latest} is available (you have ${installed}).`,
    `Review:  npm diff --diff=${pkg}@${installed} --diff=${pkg}@${latest}`,
    `Upgrade: pi install npm:${pkg}@${latest}`,
    "Silence: PI_CODE_HARNESS_NO_UPDATE_CHECK=1",
  ].join("\n");
}
