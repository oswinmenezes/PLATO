import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { EyeOffIcon, UserSearchIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { BadgeCollection } from "@/components/achievement-badges";
import { StreakBadge, XpBadge } from "@/components/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { badgeShortLabel } from "@/modules/gamification/badges";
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
  following: "Follow people from Discover people to compare streaks.",
};

const EMPTY_METRIC: Partial<Record<Metric, string>> = {
  dsa: "Link and verify your LeetCode profile to join the DSA board.",
  github_contributions: "Link and verify your GitHub profile to join the contributions board.",
  github_stars: "Link and verify your GitHub profile to join the stars board.",
};

export default function LeaderboardPage({ searchParams }: PageProps<"/student/leaderboard">) {
  return (
    <>
      <PageHeader
        title="Leaderboard"
        description="XP comes only from verified activity, never from ticking boxes."
        actions={
          <Button asChild variant="outline">
            <Link href="/student/people">
              <UserSearchIcon />
              Discover people
            </Link>
          </Button>
        }
      />

      <Suspense fallback={<Skeleton className="h-36" aria-label="Loading your progress" />}>
        <StudentProgress />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-24" aria-label="Loading filters" />}>
        <FilteredBoard searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function StudentProgress() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [summary, visible] = await Promise.all([
    getXpSummary(supabase),
    getLeaderboardVisibility(supabase, viewer.userId),
  ]);
  const progress = levelProgress(summary.xp);

  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-5">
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
              Longest streak{" "}
              <span className="font-medium text-foreground tabular-nums">{summary.longest_streak}</span>{" "}
              {summary.longest_streak === 1 ? "day" : "days"}
            </p>
          </div>
          <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center">
            <span className="shrink-0 text-sm font-medium">
              Badges{" "}
              <span className="text-muted-foreground tabular-nums">
                {badgeShortLabel(summary.badges.length)}
              </span>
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
            <Link href="/student/profile" className="underline">
              Change this
            </Link>
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}

async function FilteredBoard({ searchParams }: Pick<PageProps<"/student/leaderboard">, "searchParams">) {
  const sp = await searchParams;
  const board = (BOARDS as readonly string[]).includes(String(sp.board)) ? (sp.board as Board) : "overall";
  const metric = (METRICS as readonly string[]).includes(String(sp.metric)) ? (sp.metric as Metric) : "xp";
  return (
    <>
      <BoardControls board={board} metric={metric} />
      <Suspense
        key={board + "/" + metric}
        fallback={<Skeleton className="h-48" role="status" aria-label="Loading rankings" />}
      >
        <Rankings board={board} metric={metric} />
      </Suspense>
    </>
  );
}

async function Rankings({ board, metric }: { board: Board; metric: Metric }) {
  await requireStudent();
  const rows = await getLeaderboard(await createClient(), board, metric);
  return <BoardList rows={rows} metric={metric} emptyText={EMPTY_METRIC[metric] ?? EMPTY[board]} />;
}
