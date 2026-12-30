import { expect, it } from "vitest";
import { canAutoAdvance } from "./policy";
it("requires build flag, opt-in, physical route and active session", () => {
  expect(canAutoAdvance(true, true, false, false)).toBe(true);
  expect(canAutoAdvance(false, true, false, false)).toBe(false);
  expect(canAutoAdvance(true, false, false, false)).toBe(false);
  expect(canAutoAdvance(true, true, true, false)).toBe(false);
  expect(canAutoAdvance(true, true, false, true)).toBe(false);
});
