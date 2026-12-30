export type Fix = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
};
export type Session = { index: number; paused: boolean };
export const initialSession = (): Session => ({ index: 0, paused: true });
export function assessFix(
  fix: Fix | null,
  now: number,
): "unavailable" | "uncertain" | "usable" {
  if (!fix) return "unavailable";
  if (
    ![fix.latitude, fix.longitude, fix.timestamp, fix.accuracy].every(
      (v) => typeof v === "number" && Number.isFinite(v),
    ) ||
    Math.abs(fix.latitude) > 90 ||
    Math.abs(fix.longitude) > 180 ||
    fix.accuracy! < 0 ||
    fix.accuracy! > 25 ||
    now - fix.timestamp > 10000 ||
    fix.timestamp > now + 1000
  )
    return "uncertain";
  return "usable";
}
export function advance(
  session: Session,
  count: number,
  confirmed: boolean,
): Session {
  if (session.paused || !confirmed || session.index >= count - 1)
    return session;
  return { ...session, index: session.index + 1 };
}
