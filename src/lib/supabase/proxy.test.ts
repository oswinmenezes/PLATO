import { NextRequest } from "next/server";
import { AuthRetryableFetchError } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import { updateSession } from "./proxy";

const getClaims = vi.hoisted(() => vi.fn());
vi.mock("@/lib/env", () => ({ publicEnv: {} }));
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getClaims } }) }));

it("redirects signed-out student reads before streaming and drops query parameters", async () => {
  getClaims.mockResolvedValueOnce({ data: null, error: null });
  const res = await updateSession(new NextRequest("https://example.com/student/profile?view=private"));
  expect(res.status).toBe(307);
  expect(res.headers.get("location")).toBe("https://example.com/login");
  expect(res.headers.get("cache-control")).toContain("no-store");
});

it.each([
  ["/student", "GET", { data: { claims: { sub: "student" } } }],
  ["/student", "GET", { error: new AuthRetryableFetchError("offline", 503) }],
  ["/student/jobs", "POST", { data: null }],
  ["/students", "GET", { data: null }],
  ["/login", "GET", { data: null }],
] as const)("passes %s %s to the route and its access checks", async (path, method, result) => {
  getClaims.mockResolvedValueOnce(result);
  const res = await updateSession(new NextRequest("https://example.com" + path, { method }));
  expect(res.headers.get("x-middleware-next")).toBe("1");
});
