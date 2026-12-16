"use client";

import { TrophyIcon, UserCheckIcon, UserPlusIcon } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { EarnedBadges } from "@/components/achievement-badges";
import { StreakBadge, XpBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import type { ProfileCard } from "@/modules/gamification/service";
import { followAction, profileCardAction } from "./actions";

export const initials = (name: string | null) =>
  (name ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";

/** Public card: name, avatar, level, XP, streaks, badges. No academics or contact details. */
export function ProfileCardDialog({
  userId,
  onClose,
  onFollowChange,
}: {
  userId: string | null;
  onClose: () => void;
  onFollowChange?: (userId: string, following: boolean) => void;
}) {
  const [card, setCard] = useState<ProfileCard | null | undefined>(undefined);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    profileCardAction(userId).then((c) => !cancelled && setCard(c));
    return () => {
      cancelled = true;
      setCard(undefined);
    };
  }, [userId]);

  return (
    <Dialog open={userId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {card === undefined ? (
          <div className="flex flex-col items-center gap-3 py-4" aria-busy="true">
            <DialogTitle className="sr-only">Loading profile</DialogTitle>
            <Skeleton className="size-16 rounded-full" />
            <Skeleton className="h-5 w-32" />
          </div>
        ) : card === null ? (
          <DialogHeader>
            <DialogTitle>Profile hidden</DialogTitle>
            <DialogDescription>This student has chosen not to appear on leaderboards.</DialogDescription>
          </DialogHeader>
        ) : (
          <div className="flex flex-col items-center gap-4 text-center">
            <Avatar className="size-16">
              <AvatarFallback className="text-lg">{initials(card.display_name)}</AvatarFallback>
            </Avatar>
            <DialogHeader className="items-center">
              <DialogTitle>{card.display_name ?? "Student"}</DialogTitle>
              <DialogDescription>Level {card.level}</DialogDescription>
            </DialogHeader>
            <div className="flex gap-2">
              <XpBadge xp={card.xp} />
              <StreakBadge days={card.current_streak} />
            </div>
            <p className="text-sm text-muted-foreground">
              Longest streak: {card.longest_streak} {card.longest_streak === 1 ? "day" : "days"}
            </p>
            {(card.rankings ?? []).length > 0 && (
              <section className="w-full rounded-lg border p-3 text-left" aria-label="Rankings">
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <TrophyIcon className="size-3.5" />
                  Rankings
                </h4>
                <ul className="grid grid-cols-2 gap-2">
                  {card.rankings.map((r) => (
                    <li key={r.metric} className="min-w-0 rounded-md bg-muted/50 px-2 py-1.5">
                      <p className="truncate text-[11px] text-muted-foreground">{r.label}</p>
                      <p className="text-sm font-semibold tabular-nums">
                        {r.rank ? `#${r.rank}` : "–"}
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          {r.value.toLocaleString("en-IN")} {r.unit}
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <EarnedBadges badges={card.badges} />
            {!card.is_me && (
              <Button
                variant={card.following ? "outline" : "default"}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const next = !card.following;
                    const ok = await followAction(card.user_id, next);
                    if (ok) {
                      setCard({ ...card, following: next });
                      onFollowChange?.(card.user_id, next);
                    } else {
                      toast.error("Could not update. Please try again.");
                    }
                  })
                }
              >
                {pending ? <Spinner /> : card.following ? <UserCheckIcon /> : <UserPlusIcon />}
                {card.following ? "Following" : "Follow"}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
