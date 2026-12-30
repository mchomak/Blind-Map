import { describe, expect, it } from "vitest";
import {
  reportPayload,
  sendReport,
  refreshReceipt,
  type Receipt,
} from "./reports";
const draft: Receipt = {
  key: "key",
  token: "token",
  payload: { versionId: "v", segmentId: "s", kind: "barrier", text: "closed" },
  status: "pending",
};
describe("report receipts", () => {
  it("does not attach barrier details to a confirmation", () => {
    expect(reportPayload("v", "s", "confirmed", "roadworks", "closed")).toEqual(
      { versionId: "v", segmentId: "s", kind: "confirmed" },
    );
  });
  it("retains the same request identity on failure and retry", async () => {
    const calls: RequestInit[] = [];
    const fetcher = async (_url: string, init?: RequestInit) => {
      calls.push(init!);
      if (calls.length === 1) throw Error("offline");
      return {
        ok: true,
        json: async () => ({ id: "receipt", status: "new" }),
      } as Response;
    };
    await expect(sendReport("api", draft, fetcher)).rejects.toThrow();
    const sent = await sendReport("api", draft, fetcher);
    expect(sent.id).toBe("receipt");
    expect(calls[0].headers).toEqual(calls[1].headers);
    expect(calls[0].body).toBe(calls[1].body);
  });
  it("reads server status with receipt credential", async () => {
    const sent = { ...draft, id: "r", status: "new" };
    const updated = await refreshReceipt("api", sent, async (url, init) => {
      expect(url).toBe("api/reports/r");
      expect(init?.headers).toEqual({ Authorization: "Bearer token" });
      return {
        ok: true,
        json: async () => ({ id: "r", status: "reviewed" }),
      } as Response;
    });
    expect(updated.status).toBe("reviewed");
  });
});
