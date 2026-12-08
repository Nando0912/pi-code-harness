import * as fs from "node:fs/promises";
import * as path from "node:path";

/** Minimal filesystem port; core logic depends on this, not on node:fs. */
export interface FsPort {
  exists(p: string): Promise<boolean>;
  /** Returns null when the file does not exist. */
  readText(p: string): Promise<string | null>;
  /** Writes the file, creating parent directories. */
  writeText(p: string, content: string): Promise<void>;
  /** Names of the entries in a directory; empty when it does not exist. */
  list(dir: string): Promise<string[]>;
}

export const nodeFs: FsPort = {
  exists: (p) => fs.access(p).then(() => true, () => false),
  readText: (p) => fs.readFile(p, "utf8").catch(() => null),
  async writeText(p, content) {
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, content);
  },
  list: (dir) => fs.readdir(dir).catch(() => []),
};
