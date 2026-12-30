import { describe, it, expect } from "vitest";
import {
  searchPlaces,
  toggleId,
  decodeLocal,
  resetAppearance,
  defaults,
} from "./model";
const places = [
  {
    id: "1",
    name: "Берёзка",
    address: "ул. Ленина",
    category: "Магазины",
    keywords: ["продукты"],
  },
  {
    id: "2",
    name: "Поликлиника",
    address: "ул. Мира",
    category: "Здоровье",
    keywords: [],
  },
];
describe("local catalog", () => {
  it("resets appearance without clearing the profile or saved items", () => {
    const data = {
      ...defaults,
      selectedProfile: true,
      favorites: ["r1"],
      favoritePlaces: ["p1"],
      history: ["p1"],
      settings: {
        profile: "text" as const,
        theme: "light" as const,
        textScale: "huge" as const,
        detailLevel: "detailed" as const,
      },
    };
    expect(resetAppearance(data)).toEqual({
      ...data,
      settings: {
        profile: "text",
        theme: "dark",
        textScale: "normal",
        detailLevel: "standard",
      },
    });
  });
  it("finds ё with е, including keywords and category", () => {
    expect(searchPlaces(places, "березка").map((p) => p.id)).toEqual(["1"]);
    expect(
      searchPlaces(places, "продукты", "Магазины").map((p) => p.id),
    ).toEqual(["1"]);
    expect(searchPlaces(places, "", "Здоровье").map((p) => p.id)).toEqual([
      "2",
    ]);
  });
  it("toggles favorites without duplicates", () => {
    expect(toggleId(["1"], "1")).toEqual([]);
    expect(toggleId(["1"], "2")).toEqual(["1", "2"]);
  });
  it("rejects corrupted local state", () => {
    expect(decodeLocal("{broken")).toBeNull();
    expect(decodeLocal('{"favorites":42}')).toBeNull();
  });
});
