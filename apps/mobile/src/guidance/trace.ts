import type { Step } from "../types";
import { assessFix, type Fix } from "./session";
type Projection = { distance: number; along: number; length: number };
export type TraceState = {
  index: number;
  streak: number;
  offStreak: number;
  state: "uncertain" | "tracking" | "offRoute";
  previous?: Fix;
  along?: number;
};
function project(coords: [number, number][], fix: Fix): Projection | null {
  if (coords.length < 2) return null;
  const scaleX = 111320 * Math.cos((fix.latitude * Math.PI) / 180),
    scaleY = 111320;
  let best = Infinity,
    total = 0,
    bestAlong = 0;
  for (let i = 1; i < coords.length; i++) {
    const [x1, y1] = coords[i - 1],
      [x2, y2] = coords[i];
    if (![x1, y1, x2, y2].every(Number.isFinite)) return null;
    const ax = (x1 - fix.longitude) * scaleX,
      ay = (y1 - fix.latitude) * scaleY,
      dx = (x2 - x1) * scaleX,
      dy = (y2 - y1) * scaleY;
    const length = Math.hypot(dx, dy);
    if (!length) continue;
    const t = Math.max(
      0,
      Math.min(1, -(ax * dx + ay * dy) / (length * length)),
    );
    const distance = Math.hypot(ax + t * dx, ay + t * dy);
    if (distance < best) {
      best = distance;
      bestAlong = total + t * length;
    }
    total += length;
  }
  return total && Number.isFinite(best)
    ? { distance: best, along: bestAlong, length: total }
    : null;
}
export function evaluateTrace(
  steps: Step[],
  state: TraceState,
  fix: Fix,
  now: number,
): TraceState {
  const uncertain = (): TraceState => ({
    ...state,
    streak: 0,
    offStreak: 0,
    state: "uncertain",
    previous: undefined,
    along: undefined,
  });
  if (assessFix(fix, now) !== "usable" || !steps[state.index])
    return uncertain();
  if (state.previous) {
    const elapsed = (fix.timestamp - state.previous.timestamp) / 1000;
    const dx =
        (fix.longitude - state.previous.longitude) *
        111320 *
        Math.cos((fix.latitude * Math.PI) / 180),
      dy = (fix.latitude - state.previous.latitude) * 111320;
    if (elapsed <= 0 || elapsed > 10 || Math.hypot(dx, dy) / elapsed > 3)
      return uncertain();
  }
  const here = project(steps[state.index].geometry.coordinates, fix);
  if (!here) return uncertain();
  if (here.distance > 25 + (fix.accuracy ?? 25)) {
    const offStreak = state.offStreak + 1;
    return {
      ...state,
      previous: fix,
      along: undefined,
      streak: 0,
      offStreak,
      state: offStreak >= 3 ? "offRoute" : "uncertain",
    };
  }
  const competing = steps.some(
    (step, i) =>
      Math.abs(i - state.index) > 1 &&
      (project(step.geometry.coordinates, fix)?.distance ?? Infinity) <=
        Math.max(15, here.distance + (fix.accuracy ?? 25)),
  );
  if (competing) return uncertain();
  if (
    here.distance > 15 ||
    (state.along !== undefined && here.along < state.along - 2)
  )
    return uncertain();
  const streak =
    state.along === undefined || here.along - state.along >= 0.5
      ? state.streak + 1
      : 1;
  if (
    streak >= 3 &&
    here.length - here.along <= 8 &&
    !steps[state.index].requiresConfirmation &&
    state.index < steps.length - 1
  )
    return {
      index: state.index + 1,
      streak: 0,
      offStreak: 0,
      state: "tracking",
      previous: fix,
    };
  return {
    ...state,
    previous: fix,
    along: here.along,
    streak,
    offStreak: 0,
    state: "tracking",
  };
}
