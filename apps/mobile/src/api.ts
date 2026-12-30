import Constants from "expo-constants";
import { Platform } from "react-native";
import type { Place, Route } from "./types";
const host =
  Platform.OS === "web" && typeof window !== "undefined"
    ? window.location.hostname
    : Constants.expoConfig?.hostUri?.split(":")[0] || "localhost";
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL || `http://${host}:18462/api/v1`
).replace(/\/$/, "");
async function get<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
export const getPlaces = () => get<Place[]>("/places");
export const getRoutes = () => get<Route[]>("/routes");
export const getRoute = (id: string) =>
  get<Route>(`/routes/${encodeURIComponent(id)}`);
