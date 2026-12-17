import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Viewer } from "@/modules/identity/types";
import type { GitHubStats, LeetCodeStats, Platform } from "@/modules/student/coding-profiles";
import { normalizeCodingStats } from "@/modules/student/coding-stats-shape";
import { getProfileCard, searchStudents, type BoardRow, type ProfileCard } from "./service";
import type { CodingMetric } from "./metrics";

type Client = SupabaseClient<Database>;
export type Person = Omit<BoardRow, "metric_value" | "rank"> & {
  rank: number | null;
  following: boolean;
};
export type Directory = { people: Person[]; more: boolean };
type Account<T> = { handle: string; fetchedAt: string | null; stats: T | null };
export type Portfolio = Person & {
  badges: ProfileCard["badges"];
  skills: string[];
  activeDays: Record<string, number> | null;
  followers: number | null;
  followingCount: number | null;
  codingRanks: Partial<Record<CodingMetric, number>> | null;
  github: Account<GitHubStats> | null;
  leetcode: Account<LeetCodeStats> | null;
  canFollow: boolean;
  today: string;
};
type RawProfile = Omit<Portfolio, "github" | "leetcode" | "canFollow" | "today"> & {
  coding: Partial<Record<Platform, Account<unknown>>> | null;
};

const PAGE_SIZE = 24;
export async function directory(
  db: Client,
  viewer: Viewer,
  query: string,
  offset = 0,
): Promise<Directory | null> {
  const { data, error } = await db.rpc("discover_students", { p_query: query, p_offset: offset });
  // Keep the student board usable during a rolling database deployment.
  if (error?.code === "PGRST202" && viewer.accountType === "student") {
    const rows = await searchStudents(db, viewer.userId, query, offset + PAGE_SIZE + 1);
    return { people: rows.slice(offset, offset + PAGE_SIZE), more: rows.length > offset + PAGE_SIZE };
  }
  if (error || !Array.isArray(data)) return null;
  return { people: (data as unknown as Person[]).slice(0, PAGE_SIZE), more: data.length > PAGE_SIZE };
}

export async function portfolio(db: Client, viewer: Viewer, id: string): Promise<Portfolio | null> {
  const { data, error } = await db.rpc("discover_students", { p_user: id });
  const today = new Date().toISOString().slice(0, 10);
  if (error?.code === "PGRST202" && viewer.accountType === "student") {
    const card = await getProfileCard(db, id);
    if (!card) return null;
    const ranks = Object.fromEntries(card.rankings.map((r) => [r.metric, r.rank]));
    return {
      ...card,
      rank: ranks.xp ?? null,
      codingRanks: ranks,
      skills: [],
      activeDays: null,
      followers: null,
      followingCount: null,
      github: null,
      leetcode: null,
      canFollow: !card.is_me,
      today,
    };
  }
  if (error) throw new Error("Profile unavailable");
  const row = (data as unknown as RawProfile[])?.[0];
  if (!row) return null;
  const { coding, ...profile } = row;
  const gh = coding?.github,
    lc = coding?.leetcode;
  const github = normalizeCodingStats("github", gh?.stats) as GitHubStats | null;
  if (github?.projects && gh) {
    github.projects = github.projects
      .filter((project) => /^[\w.-]+$/.test(project.name) && ![".", ".."].includes(project.name))
      .map((project) => ({
        ...project,
        url: "https://github.com/" + encodeURIComponent(gh.handle) + "/" + project.name,
      }));
  }
  return {
    ...profile,
    canFollow: viewer.accountType === "student" && !profile.is_me,
    today,
    github: gh ? { ...gh, stats: github } : null,
    leetcode: lc
      ? { ...lc, stats: normalizeCodingStats("leetcode", lc.stats) as LeetCodeStats | null }
      : null,
  };
}
