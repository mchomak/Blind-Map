import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  AccessibilitySettings,
  UserReport,
  SurveyDemoSession,
} from "../types";
export const CACHE_KEY = "mbb:prototype:v1";
export interface Cache {
  settings: AccessibilitySettings;
  favoritePlaceIds: string[];
  favoriteRouteIds: string[];
  reports: UserReport[];
  surveys: SurveyDemoSession[];
}
export const defaultCache = (): Cache => ({
  settings: { theme: "dark", textScale: "normal", detailLevel: "standard" },
  favoritePlaceIds: [],
  favoriteRouteIds: [],
  reports: [],
  surveys: [],
});
type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const strings = (x: unknown): x is string[] =>
  Array.isArray(x) && x.every((v) => typeof v === "string");
function valid(x: unknown): x is Cache {
  if (!x || typeof x !== "object") return false;
  const c = x as Cache;
  const s = c.settings;
  return (
    !!s &&
    (s.profile === undefined || s.profile === "map" || s.profile === "text") &&
    ["dark", "light", "contrast"].includes(s.theme) &&
    ["normal", "large", "huge"].includes(s.textScale) &&
    ["short", "standard", "detailed"].includes(s.detailLevel) &&
    strings(c.favoritePlaceIds) &&
    strings(c.favoriteRouteIds) &&
    Array.isArray(c.reports) &&
    c.reports.every(
      (r) =>
        r &&
        typeof r.id === "string" &&
        typeof r.createdAt === "string" &&
        typeof r.locationLabel === "string" &&
        r.status === "local-pending",
    ) &&
    Array.isArray(c.surveys) &&
    c.surveys.every(
      (s) =>
        s &&
        typeof s.id === "string" &&
        typeof s.routeId === "string" &&
        typeof s.stage === "string" &&
        typeof s.progress === "number" &&
        strings(s.observations) &&
        s.status === "local-pending",
    )
  );
}
export function readCache(storage: StorageLike, key = CACHE_KEY): {
  data: Cache;
  available: boolean;
} {
  try {
    const raw = storage.getItem(key);
    if (!raw) return { data: defaultCache(), available: true };
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      return { data: defaultCache(), available: true };
    }
    return { data: valid(value) ? value : defaultCache(), available: true };
  } catch {
    return { data: defaultCache(), available: false };
  }
}
export function writeCache(storage: StorageLike, data: Cache, key = CACHE_KEY): boolean {
  try {
    storage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
function browserStorage(): StorageLike {
  return window.localStorage;
}
export interface Store extends Cache {
  storageAvailable: boolean;
  audioMemos: Record<string, Blob>;
  setAudioMemo: (id: string, blob: Blob) => void;
  setSettings: (patch: Partial<AccessibilitySettings>) => boolean;
  togglePlace: (id: string) => boolean;
  toggleRoute: (id: string) => boolean;
  addReport: (report: UserReport) => boolean;
  addSurvey: (survey: SurveyDemoSession) => boolean;
  reset: () => boolean;
}
const Context = createContext<Store | null>(null);
export function StoreProvider({ children, cacheKey = CACHE_KEY }: { children: ReactNode; cacheKey?: string }) {
  const initial = useRef<{ data: Cache; available: boolean } | null>(null);
  if (!initial.current) {
    try {
      initial.current = readCache(browserStorage(), cacheKey);
    } catch {
      initial.current = { data: defaultCache(), available: false };
    }
  }
  const [audioMemos, setAudioMemos] = useState<Record<string, Blob>>({});
  const [data, setData] = useState(initial.current.data);
  const dataRef = useRef(data);
  const [storageAvailable, setAvailable] = useState(initial.current.available);
  const save = (next: Cache) => {
    dataRef.current = next;
    setData(next);
    let ok = false;
    try {
      ok = writeCache(browserStorage(), next, cacheKey);
    } catch {
      ok = false;
    }
    setAvailable(ok);
    return ok;
  };
  const toggle = (key: "favoritePlaceIds" | "favoriteRouteIds", id: string) => {
    const prev = dataRef.current;
    return save({
      ...prev,
      [key]: prev[key].includes(id)
        ? prev[key].filter((x) => x !== id)
        : [...prev[key], id],
    });
  };
  const value: Store = {
    ...data,
    storageAvailable,
    audioMemos,
    setAudioMemo: (id, blob) => setAudioMemos(prev => ({ ...prev, [id]: blob })),
    setSettings: (patch) =>
      save({
        ...dataRef.current,
        settings: { ...dataRef.current.settings, ...patch },
      }),
    togglePlace: (id) => toggle("favoritePlaceIds", id),
    toggleRoute: (id) => toggle("favoriteRouteIds", id),
    addReport: (report) =>
      dataRef.current.reports.some((r) => r.id === report.id)
        ? storageAvailable
        : save({
            ...dataRef.current,
            reports: [...dataRef.current.reports, report],
          }),
    addSurvey: (survey) =>
      dataRef.current.surveys.some((s) => s.id === survey.id)
        ? storageAvailable
        : save({
            ...dataRef.current,
            surveys: [...dataRef.current.surveys, survey],
          }),
    reset: () => {
      let ok = false;
      try {
        browserStorage().removeItem(cacheKey);
        ok = true;
      } catch {
        ok = false;
      }
      if (!ok && cacheKey !== CACHE_KEY) {
        setAvailable(false);
        return false;
      }
      setAudioMemos({});
      const next = defaultCache();
      dataRef.current = next;
      setData(next);
      setAvailable(ok);
      return ok;
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useStore(): Store {
  const value = useContext(Context);
  if (!value) throw new Error("useStore requires StoreProvider");
  return value;
}
