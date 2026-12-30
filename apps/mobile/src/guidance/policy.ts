export function canAutoAdvance(
  flag: boolean,
  optedIn: boolean,
  isTest: boolean,
  paused: boolean,
): boolean {
  return flag && optedIn && !isTest && !paused;
}
export function isValidThroughUtcDay(date: string, now: number): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const start = Date.parse(`${date}T00:00:00Z`);
  return (
    Number.isFinite(start) &&
    new Date(start).toISOString().slice(0, 10) === date &&
    now < start + 86400000
  );
}
export function canResumeAuto(a: {
  flag: boolean;
  optedIn: boolean;
  isTest: boolean;
  valid: boolean;
  tracking: boolean;
  streak: number;
  fixTime: number;
  now: number;
}): boolean {
  return (
    a.flag &&
    a.optedIn &&
    !a.isTest &&
    a.valid &&
    a.tracking &&
    a.streak >= 3 &&
    a.now >= a.fixTime &&
    a.now - a.fixTime <= 10000
  );
}
export function isWithdrawnError(error: unknown): boolean {
  return error instanceof Error && /^HTTP (404|410)$/.test(error.message);
}
export function showActiveInstruction(isTest: boolean, paused: boolean): boolean {
  return isTest || !paused;
}
