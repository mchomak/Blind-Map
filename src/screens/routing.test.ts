import { describe, expect, it } from "vitest";
import { guardedPath } from "./routing";
describe("navigation start guard", () => {
  it("returns direct or reloaded navigation to route preview", () => {
    expect(guardedPath("/navigate/clinic-main", null)).toBe(
      "/route/clinic-main",
    );
    expect(guardedPath("/navigate/clinic-main", "clinic-main")).toBe(
      "/navigate/clinic-main",
    );
    expect(guardedPath("/settings", null)).toBe("/settings");
  });
});
