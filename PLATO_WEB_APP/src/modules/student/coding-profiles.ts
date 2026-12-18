import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";
import { normalizeCodingStats } from "./coding-stats-shape";
import { classifyProject, parseGitHubContributions, type ProjectCategory } from "./coding-stats";

type Client = SupabaseClient<Database>;

export const PLATFORMS = ["leetcode", "github"] as const;
export type Platform = (typeof PLATFORMS)[number];
export const HANDLE_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,38}$/;

type Counts = { all: number; easy: number; medium: number; hard: number };
/** Daily counts keyed by UTC date (YYYY-MM-DD), past year. */
export type Calendar = Record<string, number>;

export type LeetCodeStats = {
  solved: Counts;
  totals?: Counts;
  ranking: number | null;
  contest: { rating: number; attended: number } | null;
  calendar?: Calendar;
  streak?: number;
  activeDays?: number;
};
export type GitHubProject = {
  name: string;
  description: string | null;
  language: string | null;
  stars: number;
  url: string;
  topics: string[];
  updatedAt: string | null;
  category: ProjectCategory;
};

export type GitHubStats = {
  repos: number;
  followers: number;
  stars: number;
  languages: { name: string; repos: number; stars: number }[];
  /** Older stored profiles may not have these yet until stats are refreshed. */
  projects?: GitHubProject[];
  calendar?: Calendar;
  contributions?: number;
};

export type CodingProfile = {
  platform: Platform;
  handle: string;
  token: string;
  verifiedAt: string | null;
  testMode: boolean;
  fetchedAt: string | null;
  stats: LeetCodeStats | GitHubStats | null;
};

type Fetched<S> = { ok: true; bio: string; stats: S } | { ok: false; reason: "not_found" | "unavailable" };

const TIMEOUT = 8000;
const UA = "PLATO placement platform";

async function fetchLeetCode(handle: string): Promise<Fetched<LeetCodeStats>> {
  try {
    const res = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json", Referer: "https://leetcode.com", "User-Agent": UA },
      body: JSON.stringify({
        query: `query($u: String!) {
          allQuestionsCount { difficulty count }
          matchedUser(username: $u) {
            profile { aboutMe ranking }
            submitStatsGlobal { acSubmissionNum { difficulty count } }
            userCalendar { streak totalActiveDays submissionCalendar }
          }
          userContestRanking(username: $u) { rating attendedContestsCount }
        }`,
        variables: { u: handle },
      }),
      signal: AbortSignal.timeout(TIMEOUT),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, reason: "unavailable" };
    const json = (await res.json()) as {
      data?: {
        allQuestionsCount?: { difficulty: string; count: number }[];
        matchedUser: null | {
          profile: { aboutMe: string | null; ranking: number | null };
          submitStatsGlobal: { acSubmissionNum: { difficulty: string; count: number }[] };
          userCalendar?: { streak: number; totalActiveDays: number; submissionCalendar: string } | null;
        };
        userContestRanking: null | { rating: number; attendedContestsCount: number };
      };
    };
    const u = json.data?.matchedUser;
    if (!u) return { ok: false, reason: "not_found" };
    const n = (d: string) => u.submitStatsGlobal.acSubmissionNum.find((x) => x.difficulty === d)?.count ?? 0;
    const c = json.data?.userContestRanking;
    const all = json.data?.allQuestionsCount ?? [];
    const t = (d: string) => all.find((x) => x.difficulty === d)?.count ?? 0;
    const cal = u.userCalendar;
    return {
      ok: true,
      bio: u.profile.aboutMe ?? "",
      stats: {
        solved: { all: n("All"), easy: n("Easy"), medium: n("Medium"), hard: n("Hard") },
        totals: all.length ? { all: t("All"), easy: t("Easy"), medium: t("Medium"), hard: t("Hard") } : undefined,
        ranking: u.profile.ranking ?? null,
        contest: c && c.attendedContestsCount > 0 ? { rating: Math.round(c.rating), attended: c.attendedContestsCount } : null,
        calendar: cal ? parseLeetCodeCalendar(cal.submissionCalendar) : undefined,
        streak: cal?.streak ?? undefined,
        activeDays: cal?.totalActiveDays ?? undefined,
      },
    };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

/** LeetCode sends {"<unix seconds>": count}; keep the past year as UTC dates. */
export function parseLeetCodeCalendar(raw: string, now = Date.now()): Calendar {
  const out: Calendar = {};
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    const from = now - 366 * 86_400_000;
    for (const [ts, v] of Object.entries(obj)) {
      const ms = Number(ts) * 1000;
      const n = Number(v);
      if (!Number.isFinite(ms) || !Number.isFinite(n) || n <= 0 || ms < from || ms > now + 86_400_000) continue;
      const day = new Date(ms).toISOString().slice(0, 10);
      out[day] = (out[day] ?? 0) + Math.floor(n);
    }
  } catch {
    // Ignore a malformed calendar; the rest of the stats still show.
  }
  return out;
}

/** Contribution calendar needs an authenticated GitHub API call (GITHUB_TOKEN). */
async function fetchGitHubCalendar(handle: string, token: string): Promise<{ calendar: Calendar; total: number } | null> {
  try {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": UA },
      body: JSON.stringify({
        query: `query($u: String!) { user(login: $u) { contributionsCollection { contributionCalendar {
          totalContributions weeks { contributionDays { date contributionCount } } } } } }`,
        variables: { u: handle },
      }),
      signal: AbortSignal.timeout(TIMEOUT),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: { user: null | { contributionsCollection: { contributionCalendar: {
        totalContributions: number;
        weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
      } } } };
    };
    const cc = json.data?.user?.contributionsCollection.contributionCalendar;
    if (!cc) return null;
    const calendar: Calendar = {};
    for (const w of cc.weeks) for (const d of w.contributionDays) if (d.contributionCount > 0) calendar[d.date] = d.contributionCount;
    return { calendar, total: cc.totalContributions };
  } catch {
    return null;
  }
}

/**
 * Public contribution feed, used when GITHUB_TOKEN is not configured (or the
 * authenticated GraphQL call fails). Keeps the heatmap working out of the box.
 */
async function fetchPublicCalendar(handle: string): Promise<{ calendar: Calendar; total: number } | null> {
  try {
    const res = await fetch(
      `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(handle)}?y=last`,
      { signal: AbortSignal.timeout(TIMEOUT), cache: "no-store" },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      contributions?: { date: string; count: number }[];
      total?: { lastYear?: number };
    };
    if (!Array.isArray(json.contributions)) return null;
    const parsed = parseGitHubContributions(json.contributions);
    return { calendar: parsed.calendar, total: json.total?.lastYear ?? parsed.total };
  } catch {
    return null;
  }
}

async function fetchGitHub(handle: string): Promise<Fetched<GitHubStats>> {
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": UA };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const user = await fetch(`https://api.github.com/users/${encodeURIComponent(handle)}`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT),
      cache: "no-store",
    });
    if (user.status === 404) return { ok: false, reason: "not_found" };
    if (!user.ok) return { ok: false, reason: "unavailable" };
    const u = (await user.json()) as { bio: string | null; public_repos: number; followers: number; type: string };
    if (u.type !== "User") return { ok: false, reason: "not_found" };
    const reposRes = await fetch(`https://api.github.com/users/${encodeURIComponent(handle)}/repos?per_page=100&type=owner&sort=pushed`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT),
      cache: "no-store",
    });
    type Repo = {
      name: string;
      description: string | null;
      language: string | null;
      stargazers_count: number;
      html_url: string;
      topics?: string[];
      pushed_at: string | null;
      fork: boolean;
      archived: boolean;
      private: boolean;
    };
    const repos = reposRes.ok ? ((await reposRes.json()) as Repo[]) : [];
    const own = repos.filter((r) => !r.private && !r.fork && !r.archived);
    const langs = new Map<string, { repos: number; stars: number }>();
    for (const r of own) {
      if (!r.language) continue;
      const entry = langs.get(r.language) ?? { repos: 0, stars: 0 };
      entry.repos += 1;
      entry.stars += r.stargazers_count;
      langs.set(r.language, entry);
    }
    const cal =
      (process.env.GITHUB_TOKEN ? await fetchGitHubCalendar(handle, process.env.GITHUB_TOKEN) : null) ??
      (await fetchPublicCalendar(handle));
    const projects = [...own]
      .sort((a, b) => b.stargazers_count - a.stargazers_count || (b.pushed_at ?? "").localeCompare(a.pushed_at ?? ""))
      .map((r) => ({
        name: r.name,
        description: r.description,
        language: r.language,
        stars: r.stargazers_count,
        url: r.html_url,
        topics: (r.topics ?? []).slice(0, 6),
        updatedAt: r.pushed_at,
        category: classifyProject({
          name: r.name,
          description: r.description,
          language: r.language,
          topics: r.topics ?? [],
        }),
      }));
    return {
      ok: true,
      bio: u.bio ?? "",
      stats: {
        repos: u.public_repos,
        followers: u.followers,
        stars: own.reduce((s, r) => s + r.stargazers_count, 0),
        languages: [...langs.entries()]
          .sort((a, b) => b[1].repos - a[1].repos || b[1].stars - a[1].stars)
          .slice(0, 6)
          .map(([name, v]) => ({ name, ...v })),
        projects,
        calendar: cal?.calendar,
        contributions: cal?.total,
      },
    };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

const fetchProfile = (platform: Platform, handle: string) => (platform === "leetcode" ? fetchLeetCode(handle) : fetchGitHub(handle));

export async function codingTestMode(supabase: Client) {
  const { data } = await supabase.rpc("coding_test_mode", {});
  return data === true;
}

export async function getCodingProfiles(supabase: Client, userId: string, testMode?: boolean): Promise<CodingProfile[]> {
  const [testing, { data }] = await Promise.all([
    testMode ?? codingTestMode(supabase),
    supabase
      .from("external_profiles")
      .select("platform, handle, verify_token, verified_at, last_fetched_at, stats")
      .eq("student_id", userId),
  ]);
  return (data ?? []).map((r) => ({
    platform: r.platform as Platform,
    handle: r.handle,
    token: r.verify_token,
    verifiedAt: r.verified_at,
    fetchedAt: r.last_fetched_at,
    testMode: testing && !r.verified_at,
    stats: r.verified_at || testing ? normalizeCodingStats(r.platform as Platform, r.stats) : null,
  }));
}

type Result = { ok: boolean; message: string };

export async function saveHandle(supabase: Client, userId: string, platform: Platform, handle: string): Promise<Result> {
  const { error } = await supabase
    .from("external_profiles")
    .upsert({ student_id: userId, platform, handle }, { onConflict: "student_id,platform" });
  if (error) return { ok: false, message: "Could not save that username." };
  if (await codingTestMode(supabase)) return refreshProfile(supabase, userId, platform);
  return { ok: true, message: "Saved. Now add the code to your bio and verify." };
}

export async function removeProfile(supabase: Client, userId: string, platform: Platform): Promise<Result> {
  const { error } = await supabase.from("external_profiles").delete().eq("student_id", userId).eq("platform", platform);
  return error ? { ok: false, message: "Could not remove it." } : { ok: true, message: "Removed." };
}

const UNAVAILABLE = "Couldn't reach the site right now. Try again in a minute.";
const NAME = { leetcode: "LeetCode", github: "GitHub" } as const;

/**
 * Ownership check: the Plato code must appear in the account's public bio.
 * Only then does trusted server code (service role) mark it verified and
 * store stats. The student's own client can never set these columns.
 */
export async function verifyProfile(supabase: Client, userId: string, platform: Platform): Promise<Result> {
  const { data: row } = await supabase
    .from("external_profiles")
    .select("handle, verify_token, verified_at, last_checked_at")
    .eq("student_id", userId)
    .eq("platform", platform)
    .maybeSingle();
  if (!row) return { ok: false, message: "Add your username first." };
  if (row.verified_at) return { ok: true, message: "Already verified." };
  if (row.last_checked_at && Date.now() - new Date(row.last_checked_at).getTime() < 15_000) {
    return { ok: false, message: "Please wait a few seconds before checking again." };
  }

  const admin = createAdminClient();
  type Patch = Database["public"]["Tables"]["external_profiles"]["Update"];
  const update = (patch: Patch) =>
    admin.from("external_profiles").update(patch).eq("student_id", userId).eq("platform", platform).eq("handle", row.handle);
  const now = new Date().toISOString();
  const found = await fetchProfile(platform, row.handle);
  if (!found.ok) {
    await update({ last_checked_at: now });
    return { ok: false, message: found.reason === "not_found" ? `No ${NAME[platform]} account called “${row.handle}”.` : UNAVAILABLE };
  }
  if (!found.bio.toLowerCase().includes(row.verify_token.toLowerCase())) {
    await update({ last_checked_at: now });
    return {
      ok: false,
      message: `We couldn't find ${row.verify_token} in your ${NAME[platform]} bio yet. Save your bio there, wait a moment and try again.`,
    };
  }
  const { error } = await update({ verified_at: now, stats: found.stats as unknown as Json, last_fetched_at: now, last_checked_at: now });
  if (error?.code === "23505") return { ok: false, message: `This ${NAME[platform]} account is already verified by another Plato user.` };
  if (error) return { ok: false, message: "Could not save the verification. Please try again." };
  return { ok: true, message: `${NAME[platform]} verified. You can remove the code from your bio now.` };
}

/** Re-fetch stats without changing account ownership (at most every 10 minutes). */
export async function refreshProfile(supabase: Client, userId: string, platform: Platform): Promise<Result> {
  const { data: row } = await supabase
    .from("external_profiles")
    .select("handle, verified_at, last_fetched_at")
    .eq("student_id", userId)
    .eq("platform", platform)
    .maybeSingle();
  if (!row || (!row.verified_at && !(await codingTestMode(supabase)))) return { ok: false, message: "Verify the account first." };
  if (row.last_fetched_at && Date.now() - new Date(row.last_fetched_at).getTime() < 10 * 60_000) {
    return { ok: false, message: "Stats were updated less than 10 minutes ago." };
  }
  const found = await fetchProfile(platform, row.handle);
  if (!found.ok) return { ok: false, message: found.reason === "not_found" ? "That account no longer exists." : UNAVAILABLE };
  const update = createAdminClient()
    .from("external_profiles")
    .update({ stats: found.stats as unknown as Json, last_fetched_at: new Date().toISOString() })
    .eq("student_id", userId)
    .eq("platform", platform)
    .eq("handle", row.handle);
  const { error } = await (row.verified_at
    ? update.eq("verified_at", row.verified_at)
    : update.is("verified_at", null));
  return error ? { ok: false, message: "Could not update stats." } : { ok: true, message: "Stats updated." };
}
