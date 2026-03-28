import { vi, describe, it, expect, beforeEach } from "vitest";

// Mock next/server before importing the route
vi.mock("next/server", () => ({
  NextResponse: {
    json: vi.fn((body: unknown, init?: { status?: number }) => ({
      _body: body,
      status: init?.status ?? 200,
    })),
  },
}));

import { GET } from "@/app/api/ping/route";
import { NextResponse } from "next/server";

describe("GET /api/ping", () => {
  beforeEach(() => {
    vi.mocked(NextResponse.json).mockClear();
  });

  it("calls NextResponse.json with status 200 (default)", async () => {
    const response = (await GET()) as unknown as { _body: unknown; status: number };
    expect(response.status).toBe(200);
  });

  it("response body contains pong: true", async () => {
    const response = (await GET()) as unknown as {
      _body: { pong: boolean; timestamp: number };
      status: number;
    };
    expect(response._body.pong).toBe(true);
  });

  it("response body contains a numeric timestamp", async () => {
    const before = Date.now();
    const response = (await GET()) as unknown as {
      _body: { pong: boolean; timestamp: number };
      status: number;
    };
    const after = Date.now();
    expect(typeof response._body.timestamp).toBe("number");
    expect(response._body.timestamp).toBeGreaterThanOrEqual(before);
    expect(response._body.timestamp).toBeLessThanOrEqual(after);
  });
});
