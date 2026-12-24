export function guardedPath(path: string, activeRoute: string | null): string {
  const match = /^\/navigate\/([^/]+)$/.exec(path);
  return match && match[1] !== activeRoute ? `/route/${match[1]}` : path;
}
