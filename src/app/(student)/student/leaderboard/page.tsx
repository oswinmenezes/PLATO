import { EyeOffIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { BadgeCollection } from "@/components/achievement-badges";
import { StreakBadge, XpBadge } from "@/components/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { BADGES } from "@/modules/gamification/badges";
import { levelProgress } from "@/modules/gamification/levels";
import {
  BOARDS,
  getLeaderboard,
  getLeaderboardVisibility,
  getXpSummary,
  METRICS,
  type Board,
  type Metric,
} from "@/modules/gamification/service";
import { BoardControls } from "./board-controls";
import { BoardList } from "./board-list";

export const metadata: Metadata = { title: "Leaderboard · PLATO" };

const EMPTY: Record<Board, string> = {
  overall: "Earn XP by taking part in contests and practice.",
  weekly: "Nobody has earned XP this week yet (weeks start Monday, IST).",
  org: "Join your college with a join code to see your college board.",
  following: "Follow classmates from their profile cards to compare streaks.",
};

export default async function LeaderboardPage({ searchParams }: PageProps<"/student/leaderboard">) {
  const sp = await searchParams;
  const board = (BOARDS as readonly string[]).includes(String(sp.board)) ? (sp.board as Board) : "overall";
  const metric = (METRICS as readonly string[]).includes(String(sp.metric)) ? (sp.metric as Metric) : "xp";
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [summary, rows, visible] = await Promise.all([
    getXpSummary(supabase),
    getLeaderboard(supabase, board, metric),
    getLeaderboardVisibility(supabase, viewer.userId),
  ]);
  const progress = levelProgress(summary.xp);

  return (
    <>
      <PageHeader title="Leaderboard" description="XP comes only from verified activity, never from ticking boxes." />
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <XpBadge xp={summary.xp} />
            <StreakBadge days={summary.current_streak} />
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <div className="flex justify-between text-sm">
              <span className="font-medium">Level {progress.level}</span>
              <span className="text-muted-foreground tabular-nums">
                {summary.xp} / {progress.to} XP
              </span>
            </div>
            <Progress value={progress.ratio * 100} aria-label={`Progress to level ${progress.level + 1}`} />
          </div>
          <p className="text-sm text-muted-foreground">
            Longest streak <span className="font-medium text-foreground tabular-nums">{summary.longest_streak}</span>{" "}
            {summary.longest_streak === 1 ? "day" : "days"}
          </p>
          </div>
          <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center">
            <span className="text-sm font-medium">
              Badges <span className="text-muted-foreground tabular-nums">{summary.badges.length}/{BADGES.length}</span>
            </span>
            <BadgeCollection badges={summary.badges} tz={viewer.timezone} />
          </div>
        </CardContent>
      </Card>
      {!visible && (
        <Alert>
          <EyeOffIcon />
          <AlertDescription>
            You are hidden from other students. You still see your own rank.{" "}
            <Link href="/student/profile" className="underline">Change this</Link>
          </AlertDescription>
        </Alert>
      )}
      <BoardControls board={board} metric={metric} />
      <BoardList rows={rows} metric={metric} emptyText={EMPTY[board]} />
    </>
  );
}
