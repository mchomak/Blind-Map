export interface Session {
  index: number;
  paused: boolean;
  inaccurate: boolean;
}
export const initialSession = (): Session => ({
  index: 0,
  paused: false,
  inaccurate: false,
});
export function visibleRouteSteps<T>(session: Session, steps: T[]): T[] {
  return session.inaccurate ? [] : steps;
}
export function advance(
  session: Session,
  direction: number,
  count: number,
): Session {
  if (session.paused || session.inaccurate) return session;
  return {
    ...session,
    index: Math.max(0, Math.min(count - 1, session.index + direction)),
  };
}
