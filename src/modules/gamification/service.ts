import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { EarnedBadge } from "./badges";

type Client = SupabaseClient<Database>;

export const BOARDS = ["overall", "weekly", "org", "following"] as const;
export const METRICS = ["xp", "current_streak", "longest_streak"] as const;
export type Board = (typeof BOARDS)[number];
export type Metric = (typeof METRICS)[number];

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
  is_me: boolean;
};

export async function getLeaderboard(supabase: Client, board: Board, metric: Metric, limit = 50): Promise<BoardRow[]> {
  const { data } = await supabase.rpc("leaderboard", { p_board: board, p_metric: metric, p_limit: limit });
  return (data ?? []).map((r) => ({
    rank: Number(r.rank),
    user_id: r.user_id,
    display_name: r.display_name,
    level: r.level,
    xp: Number(r.xp),
    current_streak: r.current_streak,
    longest_streak: r.longest_streak,
    is_me: r.is_me,
  }));
}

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
};

export async function getProfileCard(supabase: Client, userId: string): Promise<ProfileCard | null> {
  const { data } = await supabase.rpc("public_profile_card", { p_user: userId });
  return (data as ProfileCard | null) ?? null;
}

export async function setFollow(supabase: Client, me: string, other: string, follow: boolean) {
  const { error } = follow
    ? await supabase.from("follows").insert({ follower_id: me, followee_id: other })
    : await supabase.from("follows").delete().eq("follower_id", me).eq("followee_id", other);
  return !error;
}

export async function getLeaderboardVisibility(supabase: Client, userId: string): Promise<boolean> {
  const { data } = await supabase.from("profiles").select("show_on_leaderboards").eq("id", userId).maybeSingle();
  return data?.show_on_leaderboards ?? true;
}

export async function setLeaderboardVisibility(supabase: Client, userId: string, show: boolean) {
  const { error } = await supabase.from("profiles").update({ show_on_leaderboards: show }).eq("id", userId);
  return !error;
}
