import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { decodeLocal, defaults, type LocalData } from "./model";
const key = "doydu-local-v1";
let pending: Promise<void> = Promise.resolve();
export async function loadLocal(): Promise<LocalData> {
  const raw =
    Platform.OS === "web"
      ? globalThis.localStorage.getItem(key)
      : await SecureStore.getItemAsync(key);
  return raw ? (decodeLocal(raw) ?? defaults) : defaults;
}
export function saveLocal(value: LocalData): Promise<void> {
  const raw = JSON.stringify(value);
  const write = () =>
    Platform.OS === "web"
      ? Promise.resolve().then(() => globalThis.localStorage.setItem(key, raw))
      : SecureStore.setItemAsync(key, raw);
  const result = pending.then(write, write);
  pending = result.catch(() => {});
  return result;
}
