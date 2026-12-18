import { afterEach, expect, it, vi } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCodingProfiles, refreshProfile, saveHandle } from "./coding-profiles";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function client(testMode: boolean | null) {
  const profile = { verified_at: null, handle: "fixture", platform: "github", stats: { repos: 3 } };
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: async () => ({ data: profile }),
    upsert: async () => ({ error: null }),
    data: [profile],
  };
  return {
    rpc: async () => ({ data: testMode }),
    from: () => chain,
  } as unknown as Parameters<typeof refreshProfile>[0];
}

it.each([false, null])(
  "requires proof and hides unverified stats when test mode is %s",
  async (enabled) => {
    const db = client(enabled);
    expect(await refreshProfile(db, "student", "github")).toMatchObject({ ok: false });
    expect((await getCodingProfiles(db, "student"))[0].stats).toBeNull();
    expect(createAdminClient).not.toHaveBeenCalled();
  },
);

it.each(["github", "leetcode"] as const)(
  "syncs %s in test mode without claiming the handle",
  async (site) => {
    const update = vi.fn().mockReturnThis();
    const guard = vi.fn().mockResolvedValue({ error: null });
    const admin = { from: vi.fn().mockReturnThis(), update, eq: vi.fn().mockReturnThis(), is: guard };
    vi.mocked(createAdminClient).mockReturnValue(
      admin as unknown as ReturnType<typeof createAdminClient>,
    );
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("leetcode"))
        return Response.json({
          data: { matchedUser: { profile: {}, submitStatsGlobal: { acSubmissionNum: [] } } },
        });
      if (url.endsWith("/users/fixture"))
        return Response.json({ type: "User", public_repos: 1, followers: 5 });
      if (url.includes("/repos?")) return Response.json([]);
      return new Response(null, { status: 404 });
    });
    expect(await saveHandle(client(true), "student", site, "fixture")).toMatchObject({ ok: true });
    expect(guard).toHaveBeenCalledWith("verified_at", null);
    expect(update.mock.calls[0][0]).toHaveProperty("stats");
    expect(update.mock.calls[0][0]).not.toHaveProperty("verified_at");
  },
);
