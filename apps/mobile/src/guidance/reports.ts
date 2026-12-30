export type ReportPayload = {
  versionId: string;
  segmentId: string;
  kind: "barrier" | "confirmed";
  category?: string;
  text?: string;
};
export function reportPayload(
  versionId: string,
  segmentId: string,
  kind: "barrier" | "confirmed",
  category: string,
  text: string,
): ReportPayload {
  return {
    versionId,
    segmentId,
    kind,
    ...(kind === "barrier" && category ? { category } : {}),
    ...(kind === "barrier" && text.trim() ? { text: text.trim() } : {}),
  };
}
export type Receipt = {
  key: string;
  token: string;
  payload: ReportPayload;
  id?: string;
  status: string;
};
type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
async function read(
  response: Response,
): Promise<{ id: string; status: string }> {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (typeof data.id !== "string" || typeof data.status !== "string")
    throw new Error("Invalid receipt");
  return data;
}
export async function sendReport(
  base: string,
  receipt: Receipt,
  fetcher: Fetcher = fetch,
): Promise<Receipt> {
  const result = await read(
    await fetcher(`${base}/reports`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": receipt.key,
        Authorization: `Bearer ${receipt.token}`,
      },
      body: JSON.stringify(receipt.payload),
    }),
  );
  return { ...receipt, ...result };
}
export async function refreshReceipt(
  base: string,
  receipt: Receipt,
  fetcher: Fetcher = fetch,
): Promise<Receipt> {
  if (!receipt.id) throw new Error("No receipt");
  const result = await read(
    await fetcher(`${base}/reports/${encodeURIComponent(receipt.id)}`, {
      headers: { Authorization: `Bearer ${receipt.token}` },
    }),
  );
  return { ...receipt, ...result };
}
