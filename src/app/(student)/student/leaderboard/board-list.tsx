"use client";

import { FlameIcon, StarIcon, TrophyIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import type { BoardRow, Metric } from "@/modules/gamification/service";
import { initials, ProfileCardDialog } from "./profile-card-dialog";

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
      </Empty>
    );
  }
  const value = (r: BoardRow) => (metric === "xp" ? r.xp : metric === "current_streak" ? r.current_streak : r.longest_streak);
  const unit = metric === "xp" ? "XP" : "days";

  return (
    <>
      <ol className="flex flex-col divide-y rounded-xl border bg-card" aria-label="Leaderboard">
        {rows.map((r) => (
          <li key={r.user_id}>
            <button
              type="button"
              onClick={() => setOpen(r.user_id)}
              className={cn(
                "flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                r.is_me && "bg-primary/5",
              )}
              aria-label={`${r.display_name ?? "Student"}, rank ${r.rank}, ${value(r)} ${unit}${r.is_me ? " (you)" : ""}`}
            >
              <span className={cn("w-8 text-right font-semibold tabular-nums", r.rank <= 3 && "text-xp")}>{r.rank}</span>
              <Avatar className="size-8">
                <AvatarFallback className="text-xs">{initials(r.display_name)}</AvatarFallback>
              </Avatar>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {r.display_name ?? "Student"}
                  {r.is_me && <span className="text-muted-foreground"> (you)</span>}
                </span>
                <span className="text-xs text-muted-foreground">Level {r.level}</span>
              </span>
              <span className="flex items-center gap-1 font-semibold tabular-nums">
                {metric === "xp" ? <StarIcon className="size-4 text-xp" /> : <FlameIcon className="size-4 text-xp" />}
                {value(r)}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <ProfileCardDialog userId={open} onClose={() => setOpen(null)} />
    </>
  );
}
