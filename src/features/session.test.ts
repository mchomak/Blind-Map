import { describe, expect, it } from "vitest";
import { advance, initialSession, visibleRouteSteps } from "./session";

describe("demonstration progression", () => {
  it("respects boundaries and blocks movement while paused or inaccurate", () => {
    const start = initialSession();
    expect(advance(start, -1, 3).index).toBe(0);
    expect(advance(start, 1, 3).index).toBe(1);
    expect(advance({ ...start, paused: true }, 1, 3).index).toBe(0);
    expect(advance({ ...start, inaccurate: true }, 1, 3).index).toBe(0);
    expect(advance({ ...start, index: 2 }, 1, 3).index).toBe(2);
  });
  it("hides every route instruction while location is inaccurate and restores them after a check", () => {
    const steps = ["first instruction", "second instruction"];
    expect(visibleRouteSteps({ ...initialSession(), inaccurate: true }, steps)).toEqual([]);
    expect(visibleRouteSteps({ ...initialSession(), paused: true }, steps)).toEqual(steps);
  });
});
