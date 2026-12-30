import { describe, expect, it } from "vitest";
import { evaluateTrace, type TraceState } from "./trace";
import type { Step } from "../types";
const step = (
  id: string,
  a: number[],
  b: number[],
  requiresConfirmation = false,
): Step => ({
  id,
  short: "",
  standard: "",
  detailed: "",
  landmark: "",
  distanceM: 100,
  warnings: [],
  requiresConfirmation,
  geometry: { type: "LineString", coordinates: [a, b] as [number, number][] },
});
const steps = [
  step("a", [37, 55], [37.001, 55]),
  step("b", [37.001, 55], [37.002, 55]),
  step("c", [37.002, 55], [37.003, 55]),
];
const fixes = [37.00075, 37.00085, 37.00096].map((longitude, i) => ({
  latitude: 55,
  longitude,
  accuracy: 3,
  timestamp: 100000 + i * 3000,
}));
function run(route: Step[], points = fixes) {
  let s: TraceState = { index: 0, streak: 0, offStreak: 0, state: "uncertain" };
  for (const p of points) s = evaluateTrace(route, s, p, p.timestamp);
  return s;
}
describe("synthetic trace safety", () => {
  it("advances once for a sequence approaching the checkpoint", () =>
    expect(run(steps).index).toBe(1));
  it("does not advance on reverse movement, drift, a jump or poor accuracy", () => {
    expect(
      run(
        steps,
        [...fixes]
          .reverse()
          .map((p, i) => ({ ...p, timestamp: 100000 + i * 3000 })),
      ).index,
    ).toBe(0);
    expect(
      run(
        steps,
        fixes.map((p) => ({ ...p, accuracy: 50 })),
      ).index,
    ).toBe(0);
    expect(
      run(
        steps,
        fixes.map((p, i) => ({
          ...p,
          longitude: i === 1 ? 37.1 : p.longitude,
        })),
      ).index,
    ).toBe(0);
    expect(
      run(
        steps,
        fixes.map((p) => ({ ...p, latitude: 55.001 })),
      ).state,
    ).toBe("offRoute");
  });
  it("advances the first synthetic seed segment during demo playback", () => {
    const seed = [
      step("a", [37.62, 55.75], [37.6202, 55.7501]),
      step("b", [37.6202, 55.7501], [37.6204, 55.7502]),
      step("c", [37.6204, 55.7502], [37.6206, 55.7501]),
      step("d", [37.6206, 55.7501], [37.6208, 55.7502]),
      step("e", [37.6208, 55.7502], [37.621, 55.7503]),
    ];
    const points = [0.75, 0.85, 0.98].map((f, i) => ({
      longitude: 37.62 + 0.0002 * f,
      latitude: 55.75 + 0.0001 * f,
      accuracy: 3,
      timestamp: 100000 + (i + 1) * 3000,
    }));
    expect(run(seed, points).index).toBe(1);
  });
  it("reports sustained deviation even when other segments are far away", () => {
    const remote = [
      ...steps,
      step("remote", [37.0001, 55.0011], [37.0009, 55.0011]),
    ];
    expect(
      run(
        remote,
        fixes.map((p) => ({ ...p, latitude: 55.002 })),
      ).state,
    ).toBe("offRoute");
  });
  it("does not advance for repeated stationary fixes near a checkpoint", () => {
    expect(
      run(
        steps,
        fixes.map((p, i) => ({
          ...p,
          longitude: 37.00098,
          timestamp: 100000 + i * 3000,
        })),
      ).index,
    ).toBe(0);
  });
  it("blocks a critical point and a nearby non-adjacent competing segment", () => {
    expect(
      run([step("a", [37, 55], [37.001, 55], true), ...steps.slice(1)]).index,
    ).toBe(0);
    expect(
      run([...steps, step("loop", [37.0007, 55.00002], [37.0011, 55.00002])])
        .index,
    ).toBe(0);
  });
});
