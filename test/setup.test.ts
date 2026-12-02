import { describe, expect, it } from "vitest";
import { PREREQUISITES, formatSetup, runSetup, type SetupRunner } from "../extensions/core/setup.ts";

const SUBAGENTS = "npm:@tintinweb/pi-subagents@0.26.3";
const QUESTIONS = "npm:@juicesharp/rpiv-ask-user-question@2.16.0";

/** Fake runner: records calls, answers confirms from `answers`, fails installs listed in `failing`. */
function fakeRunner(opts: { answers?: boolean[]; failing?: string[] } = {}) {
  const answers = [...(opts.answers ?? [])];
  const confirms: string[] = [];
  const installs: string[] = [];
  const runner: SetupRunner = {
    confirm: async (_title, message) => {
      confirms.push(message);
      return answers.shift() ?? false;
    },
    install: async (source) => {
      installs.push(source);
      return opts.failing?.includes(source) ? { ok: false, output: "boom" } : { ok: true, output: "" };
    },
  };
  return { runner, confirms, installs };
}

describe("setup", () => {
  it("pins every prerequisite to an exact npm version", () => {
    expect(PREREQUISITES.map((p) => p.source)).toEqual([SUBAGENTS, QUESTIONS]);
    for (const p of PREREQUISITES) expect(p.source).toMatch(/^npm:@[\w-]+\/[\w-]+@\d+\.\d+\.\d+$/);
  });

  it("does nothing when every prerequisite tool is present", async () => {
    const { runner, confirms, installs } = fakeRunner();
    const r = await runSetup({ tools: ["Agent", "ask_user_question"], yes: false, runner });
    expect(confirms).toEqual([]);
    expect(installs).toEqual([]);
    expect(r.present).toEqual([SUBAGENTS, QUESTIONS]);
    expect(r.installed).toEqual([]);
    expect(formatSetup(r)).toContain("Nothing to install");
  });

  it("asks before each install and installs only what was confirmed, in order", async () => {
    const { runner, confirms, installs } = fakeRunner({ answers: [true, false] });
    const r = await runSetup({ tools: [], yes: false, runner });
    expect(confirms).toHaveLength(2);
    expect(confirms[0]).toContain("@tintinweb/pi-subagents@0.26.3");
    expect(installs).toEqual([SUBAGENTS]);
    expect(r.installed).toEqual([SUBAGENTS]);
    expect(r.declined).toEqual([QUESTIONS]);
  });

  it("only installs what is missing", async () => {
    const { runner, installs } = fakeRunner({ answers: [true] });
    const r = await runSetup({ tools: ["Agent"], yes: false, runner });
    expect(installs).toEqual([QUESTIONS]);
    expect(r.present).toEqual([SUBAGENTS]);
  });

  it("--yes skips confirmation", async () => {
    const { runner, confirms, installs } = fakeRunner();
    const r = await runSetup({ tools: [], yes: true, runner });
    expect(confirms).toEqual([]);
    expect(installs).toEqual([SUBAGENTS, QUESTIONS]);
    expect(r.installed).toEqual([SUBAGENTS, QUESTIONS]);
  });

  it("reports a failed install with its manual command and keeps going", async () => {
    const { runner, installs } = fakeRunner({ failing: [SUBAGENTS] });
    const r = await runSetup({ tools: [], yes: true, runner });
    expect(installs).toEqual([SUBAGENTS, QUESTIONS]);
    expect(r.failed).toEqual([{ source: SUBAGENTS, output: "boom" }]);
    expect(r.installed).toEqual([QUESTIONS]);
    expect(formatSetup(r)).toContain(`pi install ${SUBAGENTS}`);
  });

  it("asks to reload only when something was installed", async () => {
    const none = await runSetup({ tools: ["Agent", "ask_user_question"], yes: true, runner: fakeRunner().runner });
    expect(none.reload).toBe(false);
    const some = await runSetup({ tools: [], yes: true, runner: fakeRunner().runner });
    expect(some.reload).toBe(true);
  });
});
