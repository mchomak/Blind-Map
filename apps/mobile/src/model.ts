import type { Place, Settings } from "./types";
export type LocalData = {
  settings: Settings;
  selectedProfile: boolean;
  favoritePlaces: string[];
  favorites: string[];
  history: string[];
};
export const defaults: LocalData = {
  settings: {
    profile: "map",
    theme: "dark",
    detailLevel: "standard",
    textScale: "normal",
  },
  selectedProfile: false,
  favoritePlaces: [],
  favorites: [],
  history: [],
};
export const toggleId = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
export const resetAppearance = (data: LocalData): LocalData => ({
  ...data,
  settings: { ...defaults.settings, profile: data.settings.profile },
});
const normalize = (s: string) =>
  s.toLocaleLowerCase("ru").replace(/ё/g, "е").trim();
export function searchPlaces(
  places: Place[],
  query: string,
  category?: string,
) {
  const q = normalize(query);
  return places.filter(
    (p) =>
      (!category || p.category === category) &&
      normalize([p.name, p.address, ...p.keywords].join(" ")).includes(q),
  );
}
export function decodeLocal(raw: string): LocalData | null {
  try {
    const x = JSON.parse(raw);
    const s = x.settings;
    if (
      !s ||
      !["map", "text"].includes(s.profile) ||
      !["dark", "light", "contrast"].includes(s.theme) ||
      !["short", "standard", "detailed"].includes(s.detailLevel) ||
      !["normal", "large", "huge"].includes(s.textScale) ||
      typeof x.selectedProfile !== "boolean" ||
      ![x.favorites, x.favoritePlaces, x.history].every(
        (a) =>
          Array.isArray(a) && a.every((i: unknown) => typeof i === "string"),
      )
    )
      return null;
    return x;
  } catch {
    return null;
  }
}
