import * as fs from "node:fs/promises";
import * as path from "node:path";

/** Minimal filesystem port; core logic depends on this, not on node:fs. */
export interface FsPort {
  exists(p: string): Promise<boolean>;
  /** Returns null when the file does not exist. */
  readText(p: string): Promise<string | null>;
  /** Writes the file, creating parent directories. */
  writeText(p: string, content: string): Promise<void>;
}

export const nodeFs: FsPort = {
  exists: (p) => fs.access(p).then(() => true, () => false),
  readText: (p) => fs.readFile(p, "utf8").catch(() => null),
  async writeText(p, content) {
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, content);
  },
};
