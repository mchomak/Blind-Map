import { useEffect, useId, useRef, useState } from "react";

// Keep a child screen in the same hash route so browser Back preserves its parent.
export function useDemoPanel<T extends string>(initial: T, enabled: boolean) {
  const [panel, setPanel] = useState<T>(initial);
  const owner = useId();
  const restoring = useRef(false);
  const intentionalClose = useRef(false);
  const onBack = useRef<((target: T) => T | undefined) | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const routeHash = window.location.hash;
    const onPop = (event: PopStateEvent) => {
      const entry = event.state?.doyduPanel;
      const target = entry?.owner === owner ? (entry.panel as T) : initial;
      const next = !intentionalClose.current && window.location.hash === routeHash
        ? onBack.current?.(target)
        : undefined;
      intentionalClose.current = false;
      if (next) {
        window.history.pushState({ ...event.state, doyduPanel: { owner, panel: next } }, "");
        setPanel(next);
        return;
      }
      restoring.current = Boolean(!entry || entry.owner !== owner);
      setPanel(target);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [enabled, initial, owner]);

  const open = (value: T, replace = false) => {
    if (enabled) {
      const state = { ...window.history.state, doyduPanel: { owner, panel: value } };
      if (replace) window.history.replaceState(state, "");
      else window.history.pushState(state, "");
    }
    setPanel(value);
  };
  const close = () => {
    if (enabled && window.history.state?.doyduPanel?.owner === owner) {
      intentionalClose.current = true;
      window.history.back();
    }
    else setPanel(initial);
  };
  return { panel, open, close, restoring, onBack };
}
