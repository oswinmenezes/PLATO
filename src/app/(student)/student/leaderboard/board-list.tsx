"use client";

import {
  CodeXmlIcon,
  CrownIcon,
  FlameIcon,
  GitCommitHorizontalIcon,
  StarIcon,
  TrophyIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "cn";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { METRIC_UNITS, isCodingMetric, type Metric } from "@/modules/gamification/metrics";
import type { BoardRow } from "@/modules/gamification/service";
import { initials, ProfileCardDialog } from "@/components/student-profile-dialog";

const METRIC_ICON: Record<Metric, LucideIcon> = {
  xp: StarIcon,
  current_streak: FlameIcon,
  longest_streak: TrophyIcon,
  dsa: CodeXmlIcon,
  github_contributions: GitCommitHorizontalIcon,
  github_stars: StarIcon,
};

const PODIUM = [
  {
    ring: "ring-xp",
    pedestal: "from-xp/30 via-xp/15 to-transparent",
    height: "h-24 sm:h-32",
    medal: "bg-xp text-xp-foreground",
  },
  {
    ring: "ring-muted-foreground/40",
    pedestal: "from-muted-foreground/20 via-muted-foreground/10 to-transparent",
    height: "h-16 sm:h-20",
    medal: "bg-muted text-foreground",
  },
  {
    ring: "ring-chart-2/50",
    pedestal: "from-chart-2/25 via-chart-2/10 to-transparent",
    height: "h-14 sm:h-16",
    medal: "bg-chart-2/20 text-chart-2",
  },
] as const;

export function BoardList({ rows, metric, emptyText }: { rows: BoardRow[]; metric: Metric; emptyText: string }) {
  const [open, setOpen] = useState<string | null>(null);

  if (rows.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <TrophyIcon />
          </EmptyMedia>
          <EmptyTitle>Nobody here yet</EmptyTitle>
          <EmptyDescription>{emptyText}</EmptyDescription>
        </EmptyHeader>
        {isCodingMetric(metric) && (
          <Button asChild variant="outline" size="sm">
            <Link href="/student/profile">Link a coding profile</Link>
          </Button>
        )}
      </Empty>
    );
  }

  const podium = rows.length >= 3 ? rows.slice(0, 3) : [];
  const rest = rows.length >= 3 ? rows.slice(3) : rows;

  return (
    <>
      {podium.length > 0 && <Podium rows={podium} metric={metric} onOpen={setOpen} />}

      {rest.length > 0 && (
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="text-sm font-medium text-muted-foreground">
              {podium.length > 0 ? "Other members" : "Ranking"}
            </h2>
            <span className="text-xs tabular-nums text-muted-foreground">
              {rest.length} {rest.length === 1 ? "member" : "members"}
            </span>
          </div>
          <ol className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card" aria-label="Leaderboard">
            {rest.map((row, index) => {
              const Icon = METRIC_ICON[metric];
              return (
                <li
                  key={row.user_id}
                  className="animate-in fade-in fill-mode-both"
                  style={{ animationDelay: `${Math.min(index, 10) * 25}ms` }}
                >
                  <button
                    type="button"
                    onClick={() => setOpen(row.user_id)}
                    className={cn(
                      "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                      row.is_me && "bg-primary/5",
                    )}
                    aria-label={`${row.display_name ?? "Student"}, rank ${row.rank}, ${row.metric_value} ${METRIC_UNITS[metric]}${row.is_me ? " (you)" : ""}`}
                  >
                    <span
                      className={cn(
                        "w-8 shrink-0 text-right text-sm font-semibold tabular-nums",
                        row.rank <= 3 ? "text-xp" : "text-muted-foreground",
                      )}
                    >
                      {row.rank}
                    </span>
                    <Avatar className="size-9">
                      <AvatarFallback className="text-xs">{initials(row.display_name)}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {row.display_name ?? "Student"}
                        {row.is_me && <span className="text-muted-foreground"> (you)</span>}
                      </span>
                      <span className="text-xs text-muted-foreground">Level {row.level}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 font-semibold tabular-nums">
                      <Icon className="size-4 text-xp" />
                      {row.metric_value.toLocaleString("en-IN")}
                      <span className="hidden text-xs font-normal text-muted-foreground sm:inline">
                        {METRIC_UNITS[metric]}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <ProfileCardDialog userId={open} onClose={() => setOpen(null)} />
    </>
  );
}

function Podium({
  rows,
  metric,
  onOpen,
}: {
  rows: BoardRow[];
  metric: Metric;
  onOpen: (userId: string) => void;
}) {
  const Icon = METRIC_ICON[metric];
  return (
    <div className="rounded-2xl border bg-gradient-to-b from-muted/50 to-card p-4 sm:p-6">
      <ol className="grid grid-cols-3 items-end gap-2 sm:gap-4" aria-label="Top three">
        {[1, 0, 2].map((index) => {
          const row = rows[index];
          if (!row) return null;
          const style = PODIUM[index];
          const first = index === 0;
          return (
            <li key={row.user_id} className="flex min-w-0 flex-col items-center">
              <button
                type="button"
                onClick={() => onOpen(row.user_id)}
                className="group flex w-full min-w-0 flex-col items-center gap-1.5 rounded-lg p-1 text-center focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                aria-label={`${row.display_name ?? "Student"}, rank ${row.rank}, ${row.metric_value} ${METRIC_UNITS[metric]}${row.is_me ? " (you)" : ""}`}
              >
                <span className="relative">
                  {first && (
                    <CrownIcon
                      className="absolute -top-6 left-1/2 size-5 -translate-x-1/2 text-xp drop-shadow-sm"
                      aria-hidden
                    />
                  )}
                  <Avatar
                    className={cn(
                      "size-14 ring-2 ring-offset-2 ring-offset-background transition-transform duration-300 group-hover:scale-105 sm:size-20",
                      style.ring,
                    )}
                  >
                    <AvatarFallback className="text-lg font-semibold">{initials(row.display_name)}</AvatarFallback>
                  </Avatar>
                  <span
                    className={cn(
                      "absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums shadow-sm ring-2 ring-background",
                      style.medal,
                    )}
                  >
                    {row.rank}
                  </span>
                </span>
                <span className="mt-1 w-full truncate text-sm font-medium sm:text-base">
                  {row.display_name ?? "Student"}
                  {row.is_me && <span className="text-muted-foreground"> (you)</span>}
                </span>
                <span className="flex items-center gap-1 text-xs font-semibold tabular-nums text-muted-foreground sm:text-sm">
                  <Icon className="size-3.5" />
                  {row.metric_value.toLocaleString("en-IN")} {METRIC_UNITS[metric]}
                </span>
              </button>
              <div className={cn("mt-3 w-full rounded-t-xl bg-gradient-to-b", style.pedestal, style.height)} aria-hidden />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
