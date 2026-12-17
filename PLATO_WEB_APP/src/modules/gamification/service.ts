import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import type { GitHubStats, LeetCodeStats } from "@/modules/student/coding-profiles";
import type { EarnedBadge } from "./badges";
import {
  BOARDS,
  CODING_METRICS,
  METRICS,
  METRIC_LABELS,
  METRIC_UNITS,
  isCodingMetric,
  type Board,
  type CodingMetric,
  type Metric,
} from "./metrics";

type Client = SupabaseClient<any>;

export { BOARDS, METRICS };
export type { Board, Metric };

export type XpSummary = {
  xp: number;
  level: number;
  next_level_xp: number;
  today_xp: number;
  current_streak: number;
  longest_streak: number;
  badges: EarnedBadge[];
};

export async function getXpSummary(supabase: Client): Promise<XpSummary> {
  const { data } = await supabase.rpc("my_xp_summary");
  return (data as XpSummary | null) ?? { xp: 0, level: 1, next_level_xp: 100, today_xp: 0, current_streak: 0, longest_streak: 0, badges: [] };
}

export type BoardRow = {
  rank: number;
  user_id: string;
  display_name: string | null;
  level: number;
  xp: number;
  current_streak: number;
  longest_streak: number;
  /** The number for the selected metric. */
  metric_value: number;
  is_me: boolean;
};

/** The number behind a row for the selected metric. */
function valueFor(row: Omit<BoardRow, "metric_value" | "rank" | "is_me">, metric: Metric): number {
  switch (metric) {
    case "xp":
      return row.xp;
    case "current_streak":
      return row.current_streak;
    case "longest_streak":
      return row.longest_streak;
    default:
      return 0;
  }
}

export async function getLeaderboard(supabase: Client, board: Board, metric: Metric, limit = 50): Promise<BoardRow[]> {
  if (isCodingMetric(metric)) return getCodingLeaderboard(supabase, board, metric, limit);

  const { data } = await supabase.rpc("leaderboard", { p_board: board, p_metric: metric, p_limit: limit });
  return (data ?? []).map((r: any) => {
    const base = {
      user_id: r.user_id,
      display_name: r.display_name,
      level: r.level,
      xp: Number(r.xp),
      current_streak: r.current_streak,
      longest_streak: r.longest_streak,
    };
    return {
      rank: Number(r.rank),
      ...base,
      metric_value: valueFor(base, metric),
      is_me: r.is_me,
    };
  });
}

/** Pull the value we rank by out of a verified profile's stored stats. */
function codingValue(metric: CodingMetric, stats: unknown): number {
  if (!stats || typeof stats !== "object") return 0;
  if (metric === "dsa") {
    const solved = (stats as LeetCodeStats).solved;
    return Number(solved?.all ?? 0);
  }
  const github = stats as GitHubStats;
  return Number(metric === "github_contributions" ? github.contributions ?? 0 : github.stars ?? 0);
}

/** Verified coding values for every metric, keyed by student. */
function codingValuesByMetric(rows: { student_id: string; stats: unknown }[]) {
  const maps = {
    dsa: new Map<string, number>(),
    github_contributions: new Map<string, number>(),
    github_stars: new Map<string, number>(),
  };
  for (const row of rows) {
    for (const metric of CODING_METRICS) {
      const value = codingValue(metric, row.stats);
      if (value > 0) maps[metric].set(row.student_id, value);
    }
  }
  return maps;
}

/** Dense ranking over the eligible members, shared by the boards and profile cards. */
function rankCodingRows(base: BoardRow[], values: Map<string, number>): BoardRow[] {
  const sorted = base
    .map((row) => ({ ...row, metric_value: values.get(row.user_id) ?? 0 }))
    .filter((row) => row.metric_value > 0)
    .sort(
      (a, b) =>
        b.metric_value - a.metric_value ||
        (a.display_name ?? "").localeCompare(b.display_name ?? ""),
    );
  let previous: number | null = null;
  let rank = 0;
  return sorted.map((row, index) => {
    if (previous === null || row.metric_value !== previous) {
      rank = index + 1;
      previous = row.metric_value;
    }
    return { ...row, rank };
  });
}

/**
 * DSA and GitHub boards. Membership, privacy, org and following filters come
 * from the normal leaderboard RPC; only verified external profiles are ranked.
 */
async function getCodingLeaderboard(
  supabase: Client,
  board: Board,
  metric: CodingMetric,
  limit: number,
): Promise<BoardRow[]> {
  // Ask the RPC for the eligible members with their level and XP. The XP value
  // itself is not used for these boards.
  const base = await getLeaderboard(supabase, board, "xp", 1000);
  if (base.length === 0) return [];

  const { data } = await createAdminClient()
    .from("external_profiles")
    .select("student_id, stats")
    .not("verified_at", "is", null);

  const values = codingValuesByMetric(data ?? []);
  const ranked = rankCodingRows(base, values[metric]);

  // Keep the caller visible even when they rank below the cut-off, like the RPC.
  const top = ranked.slice(0, limit);
  const me = ranked.find((row) => row.is_me);
  if (me && !top.some((row) => row.user_id === me.user_id)) top.push(me);
  return top;
}

export type ProfileRanking = {
  metric: Metric;
  label: string;
  rank: number | null;
  value: number;
  unit: string;
};

export type ProfileCard = {
  user_id: string;
  display_name: string | null;
  level: number;
  xp: number;
  current_streak: number;
  longest_streak: number;
  badges: EarnedBadge[];
  is_me: boolean;
  following: boolean;
  /** Where this student stands on the boards they take part in. */
  rankings: ProfileRanking[];
};

/** Rank a visible student on XP and on each verified coding board. */
async function getProfileRankings(supabase: Client, userId: string): Promise<ProfileRanking[]> {
  const [base, profiles] = await Promise.all([
    getLeaderboard(supabase, "overall", "xp", 1000),
    createAdminClient()
      .from("external_profiles")
      .select("student_id, stats")
      .not("verified_at", "is", null),
  ]);
  const me = base.find((row) => row.user_id === userId);
  if (!me) return [];

  const rankings: ProfileRanking[] = [
    { metric: "xp", label: METRIC_LABELS.xp, rank: me.rank, value: me.xp, unit: METRIC_UNITS.xp },
  ];
  const values = codingValuesByMetric(profiles.data ?? []);
  for (const metric of CODING_METRICS) {
    const row = rankCodingRows(base, values[metric]).find((r) => r.user_id === userId);
    rankings.push({
      metric,
      label: METRIC_LABELS[metric],
      rank: row?.rank ?? null,
      value: values[metric].get(userId) ?? 0,
      unit: METRIC_UNITS[metric],
    });
  }
  return rankings;
}

export async function getProfileCard(supabase: Client, userId: string): Promise<ProfileCard | null> {
  const { data } = await supabase.rpc("public_profile_card", { p_user: userId });
  const card = (data as Omit<ProfileCard, "rankings"> | null) ?? null;
  if (!card) return null;
  return { ...card, rankings: await getProfileRankings(supabase, userId) };
}

export async function setFollow(supabase: Client, me: string, other: string, follow: boolean) {
  const { error } = follow
    ? await supabase.from("follows").insert({ follower_id: me, followee_id: other })
    : await supabase.from("follows").delete().eq("follower_id", me).eq("followee_id", other);
  return !error;
}

export type StudentResult = BoardRow & { following: boolean };

/**
 * Student directory. Uses the overall XP board for visibility and privacy
 * (hidden students never appear), then filters by display name in memory.
 * An empty query returns the highest-XP students so the page is never blank.
 */
export async function searchStudents(
  supabase: Client,
  viewerId: string,
  query: string,
  limit = 24,
): Promise<StudentResult[]> {
  const [base, follows] = await Promise.all([
    getLeaderboard(supabase, "overall", "xp", 1000),
    supabase.from("follows").select("followee_id").eq("follower_id", viewerId),
  ]);
  const following = new Set((follows.data ?? []).map((f) => f.followee_id));
  const q = query.trim().toLowerCase();
  const rows = base
    .filter((row) => row.user_id !== viewerId)
    .filter((row) => !q || (row.display_name ?? "").toLowerCase().includes(q));

  if (q) {
    rows.sort((a, b) => {
      const an = (a.display_name ?? "").toLowerCase();
      const bn = (b.display_name ?? "").toLowerCase();
      const starts = Number(!an.startsWith(q)) - Number(!bn.startsWith(q));
      return starts || an.localeCompare(bn);
    });
  }

  return rows.slice(0, limit).map((row) => ({ ...row, following: following.has(row.user_id) }));
}

export async function getLeaderboardVisibility(supabase: Client, userId: string): Promise<boolean> {
  const { data } = await supabase.from("profiles").select("show_on_leaderboards").eq("id", userId).maybeSingle();
  return data?.show_on_leaderboards ?? true;
}

export async function setLeaderboardVisibility(supabase: Client, userId: string, show: boolean) {
  const { error } = await supabase.from("profiles").update({ show_on_leaderboards: show }).eq("id", userId);
  return !error;
}
