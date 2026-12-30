import { describe, expect, it } from "vitest";
import { isValidThroughUtcDay, canResumeAuto } from "./policy";
describe("validity and resuming auto", () => {
  it("accepts the entire UTC validity day only", () => {
    expect(
      isValidThroughUtcDay(
        "2026-12-30",
        Date.parse("2026-12-30T23:59:59.999Z"),
      ),
    ).toBe(true);
    expect(
      isValidThroughUtcDay("2026-12-30", Date.parse("2026-12-31T00:00:00Z")),
    ).toBe(false);
    expect(isValidThroughUtcDay("bad", Date.now())).toBe(false);
  });
  it("only resumes after explicit opt in, valid version and stable fresh tracking", () => {
    const args = {
      flag: true,
      optedIn: true,
      isTest: false,
      valid: true,
      tracking: true,
      streak: 3,
      fixTime: 100000,
      now: 105000,
    };
    expect(canResumeAuto(args)).toBe(true);
    for (const patch of [
      { flag: false },
      { optedIn: false },
      { isTest: true },
      { valid: false },
      { tracking: false },
      { streak: 2 },
      { now: 111000 },
    ])
      expect(canResumeAuto({ ...args, ...patch })).toBe(false);
  });
});
