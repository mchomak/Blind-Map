import { describe, expect, it } from "vitest";
import { assessFix, advance, initialSession } from "./session";

const point = { latitude: 55, longitude: 37, accuracy: 5, timestamp: 100000 };
describe("guidance safety", () => {
  it("rejects stale, inaccurate, missing and invalid fixes", () => {
    expect(assessFix(null, 100000)).toBe("unavailable");
    expect(assessFix({ ...point, accuracy: 50 }, 100000)).toBe("uncertain");
    expect(assessFix({ ...point, timestamp: 80000 }, 100000)).toBe("uncertain");
    expect(assessFix({ ...point, latitude: NaN }, 100000)).toBe("uncertain");
    expect(assessFix(point, 100000)).toBe("usable");
  });
  it("never skips or advances while paused, and requires manual confirmation", () => {
    const session = initialSession();
    expect(advance(session, 3, false).index).toBe(0);
    expect(advance({ ...session, paused: false }, 3, false).index).toBe(0);
    expect(advance({ ...session, paused: false }, 3, true).index).toBe(1);
    expect(advance({ index: 2, paused: false }, 3, true).index).toBe(2);
  });
});
