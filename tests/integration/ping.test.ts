import { describe, it, expect } from "vitest";

const RAW_BASE_URL = process.env.BASE_URL ?? "";

function isHttpUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

const hasLiveServer = isHttpUrl(RAW_BASE_URL) || !!process.env.RUN_INTEGRATION;
const BASE_URL = isHttpUrl(RAW_BASE_URL) ? RAW_BASE_URL : "http://localhost:3000";

describe.skipIf(!hasLiveServer)(
  "GET /api/ping (live server)",
  () => {
    it("returns HTTP 200", async () => {
      const res = await fetch(`${BASE_URL}/api/ping`);
      expect(res.status).toBe(200);
    });

    it("returns JSON with pong: true", async () => {
      const res = await fetch(`${BASE_URL}/api/ping`);
      const body = (await res.json()) as { pong: boolean; timestamp: number };
      expect(body.pong).toBe(true);
    });

    it("returns numeric timestamp within 2 seconds of call time", async () => {
      const before = Date.now();
      const res = await fetch(`${BASE_URL}/api/ping`);
      const after = Date.now();
      const body = (await res.json()) as { pong: boolean; timestamp: number };
      expect(typeof body.timestamp).toBe("number");
      expect(body.timestamp).toBeGreaterThanOrEqual(before - 2000);
      expect(body.timestamp).toBeLessThanOrEqual(after + 2000);
    });

    it("POST returns 405", async () => {
      const res = await fetch(`${BASE_URL}/api/ping`, { method: "POST" });
      expect(res.status).toBe(405);
    });

    it("PUT returns 405", async () => {
      const res = await fetch(`${BASE_URL}/api/ping`, { method: "PUT" });
      expect(res.status).toBe(405);
    });

    it("DELETE returns 405", async () => {
      const res = await fetch(`${BASE_URL}/api/ping`, { method: "DELETE" });
      expect(res.status).toBe(405);
    });
  }
);
