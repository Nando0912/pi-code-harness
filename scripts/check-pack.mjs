// Dev-only: packs the package and fails if the tarball holds anything
// outside the allow-list, or if package.json declares runtime dependencies.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ALLOWED = [
  /^package\/package\.json$/,
  /^package\/README\.md$/,
  /^package\/LICENSE$/,
  /^package\/VENDOR\.md$/,
  /^package\/CHANGES\.md$/,
  /^package\/CHANGELOG\.md$/,
  /^package\/extensions\/harness\.ts$/,
  /^package\/extensions\/core\/[^/]+\.ts$/,
  /^package\/skills\/[a-z0-9-]+\/.+\.md$/,
  /^package\/prompts\/[a-z0-9-]+\.md$/,
];

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const problems = [];
if (pkg.dependencies && Object.keys(pkg.dependencies).length > 0) {
  problems.push(`runtime dependencies are not allowed: ${Object.keys(pkg.dependencies).join(", ")}`);
}
if (pkg.bundleDependencies || pkg.bundledDependencies) {
  problems.push("bundled dependencies are not allowed");
}

const dir = mkdtempSync(join(tmpdir(), "pi-code-harness-pack-"));
try {
  const out = execFileSync("pnpm", ["pack", "--pack-destination", dir, "--json"], { encoding: "utf8" });
  const tarball = JSON.parse(out).filename;
  const entries = execFileSync("tar", ["tzf", tarball], { encoding: "utf8" })
    .split("\n")
    .filter((line) => line && !line.endsWith("/"));
  for (const entry of entries) {
    if (!ALLOWED.some((re) => re.test(entry))) problems.push(`unexpected file in tarball: ${entry}`);
  }
  console.log(entries.sort().join("\n"));
  console.log(`\n${entries.length} files`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
