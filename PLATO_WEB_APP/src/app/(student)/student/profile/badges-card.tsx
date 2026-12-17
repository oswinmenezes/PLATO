"use client";

import { AwardIcon, ExternalLinkIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BadgeCollection } from "@/components/achievement-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { badgeCountLabel, NO_BADGES_LABEL, type EarnedBadge } from "@/modules/gamification/badges";

/** Compact badge wall; press it to open the full set in a centered dialog. */
export function BadgesCard({ badges, tz }: { badges: EarnedBadge[]; tz: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Card
        role="button"
        tabIndex={0}
        aria-label={`${badgeCountLabel(badges.length)}. Open badge list`}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className="flex-1 cursor-pointer transition-colors hover:bg-muted/30 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AwardIcon className="size-4 text-muted-foreground" />
            Badges
          </CardTitle>
          <CardDescription>{badges.length === 0 ? NO_BADGES_LABEL : badgeCountLabel(badges.length)} · press to view all</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-center">
          {badges.length === 0 ? (
            <div className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-6 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-muted">
                <AwardIcon className="size-6 text-muted-foreground" />
              </span>
              <div className="space-y-1">
                <p className="font-medium">No badges unlocked yet</p>
                <p className="mx-auto max-w-xs text-xs text-muted-foreground">
                  Keep your streak going, earn XP and join contests to unlock badges.
                </p>
              </div>
            </div>
          ) : (
            <BadgeCollection badges={badges} tz={tz} className="gap-3" />
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>All badges</DialogTitle>
            <DialogDescription>
              {badges.length === 0
                ? NO_BADGES_LABEL
                : "Hover or focus a badge to see its name and how to earn it."}
            </DialogDescription>
          </DialogHeader>
          {badges.length === 0 ? (
            <p className="mx-auto max-w-xs py-6 text-center text-sm text-muted-foreground">
              Keep your streak going, earn XP and join contests to unlock badges.
            </p>
          ) : (
            <BadgeCollection badges={badges} tz={tz} className="justify-center gap-4 py-2" />
          )}
          <div className="flex justify-end gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/student/badges">
                Badges page
                <ExternalLinkIcon />
              </Link>
            </Button>
            <DialogClose asChild>
              <Button variant="outline" size="sm">Close</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
