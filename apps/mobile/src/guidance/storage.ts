import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import type { Receipt, ReportPayload } from "./reports";
const indexKey = "doydu-receipt-index-v1";
const get = (key: string) =>
  Platform.OS === "web"
    ? Promise.resolve(globalThis.localStorage.getItem(key))
    : SecureStore.getItemAsync(key);
const put = (key: string, value: string) =>
  Platform.OS === "web"
    ? Promise.resolve(globalThis.localStorage.setItem(key, value))
    : SecureStore.setItemAsync(key, value);
const keyFor = (key: string) => `receipt-${key}`;
export async function createReceipt(payload: ReportPayload): Promise<Receipt> {
  const bytes = await Crypto.getRandomBytesAsync(32);
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  const key = Crypto.randomUUID();
  const receipt = { key, token, payload, status: "pending" };
  await saveReceipt(receipt);
  return receipt;
}
export async function saveReceipt(receipt: Receipt): Promise<void> {
  await put(keyFor(receipt.key), JSON.stringify(receipt));
  const keys = JSON.parse((await get(indexKey)) || "[]") as string[];
  if (!keys.includes(receipt.key))
    await put(indexKey, JSON.stringify([...keys, receipt.key]));
}
export async function loadReceipts(): Promise<Receipt[]> {
  const keys = JSON.parse((await get(indexKey)) || "[]") as string[];
  const values = await Promise.all(keys.map((key) => get(keyFor(key))));
  return values.flatMap((value) => {
    try {
      return value ? [JSON.parse(value) as Receipt] : [];
    } catch {
      return [];
    }
  });
}
