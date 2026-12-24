import { describe, it, expect } from "vitest";
import { readCache, writeCache, defaultCache, CACHE_KEY } from "./store";
describe("local cache", () => {
  it("falls back for corrupt or malformed data", () => {
    const storage = {
      getItem: () => "{",
      setItem: () => {},
      removeItem: () => {},
    };
    expect(readCache(storage)).toEqual({
      data: defaultCache(),
      available: true,
    });
    expect(
      readCache({
        ...storage,
        getItem: () => {
          throw Error("blocked");
        },
      }).available,
    ).toBe(false);
    expect(
      readCache({
        ...storage,
        getItem: () => JSON.stringify({ settings: null }),
      }).data,
    ).toEqual(defaultCache());
  });
  it("reports blocked writes and round-trips valid data", () => {
    let value = "";
    const storage = {
      getItem: (key: string) => (key === CACHE_KEY ? value : null),
      setItem: (_key: string, v: string) => {
        value = v;
      },
      removeItem: () => {
        value = "";
      },
    };
    const data = defaultCache();
    data.favoritePlaceIds = ["clinic"];
    expect(writeCache(storage, data)).toBe(true);
    expect(readCache(storage).data.favoritePlaceIds).toEqual(["clinic"]);
    expect(
      writeCache(
        {
          ...storage,
          setItem: () => {
            throw Error("quota");
          },
        },
        data,
      ),
    ).toBe(false);
  });
});
