import { describe, it, expect } from "vitest";
import {
  searchPlaces,
  recommendedRoute,
  routesForPlace,
  stepsForRoute,
  observations,
  routes,
  steps,
} from "./index";
describe("demo catalog", () => {
  it("searches names and addresses case insensitively with е/ё and filters", () => {
    expect(searchPlaces("ПОЛИКЛИНИКА").length).toBeGreaterThan(0);
    expect(searchPlaces("несуществующее слово")).toHaveLength(0);
    expect(
      searchPlaces("березовая").some((p) =>
        p.demoAddress.includes("Берёзовая"),
      ),
    ).toBe(true);
    expect(searchPlaces("", "park").map((p) => p.id)).toEqual(["park"]);
    expect(searchPlaces("", "park").every((p) => p.category === "park")).toBe(
      true,
    );
  });
  it("recommends only prepared current surveyed routes", () => {
    expect(recommendedRoute("clinic")?.id).toBe("clinic-main");
    expect(recommendedRoute("mfc")).toBeUndefined();
  });
  it("has consistent route and observation references and distances", () => {
    for (const route of routes) {
      const routeSteps = stepsForRoute(route.id);
      expect(route.stepIds).toEqual(routeSteps.map((s) => s.id));
      expect(routeSteps.reduce((sum, s) => sum + s.segmentDistanceM, 0)).toBe(
        route.distanceM,
      );
      expect(routesForPlace(route.destinationId)).toContain(route);
    }
    for (const obs of observations)
      if (obs.stepId) expect(steps.some((s) => s.id === obs.stepId)).toBe(true);
  });
});
