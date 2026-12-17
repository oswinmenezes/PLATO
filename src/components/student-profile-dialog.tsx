"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { Portfolio } from "@/modules/gamification/discovery";
import { followAction, profileCardAction } from "@/app/(student)/student/leaderboard/actions";

const StudentPortfolio = dynamic(() => import("@/components/student-portfolio"), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full" />,
});

export const initials = (name: string | null) =>
  (name ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";

type Props = {
  userId: string | null;
  onClose: () => void;
  onFollowChange?: (userId: string, following: boolean) => void;
  children?: ReactNode;
};

export function ProfileCardDialog({ userId, onClose, ...props }: Props) {
  return (
    <Dialog open={userId !== null} onOpenChange={(open) => !open && onClose()}>
      {userId && (
        <DialogContent className="max-h-[92dvh] grid-cols-[minmax(0,1fr)] gap-5 overflow-y-auto overscroll-contain sm:max-w-[min(54rem,94vw)] sm:p-6">
          <Profile key={userId} userId={userId} {...props} />
        </DialogContent>
      )}
    </Dialog>
  );
}

function Profile({
  userId,
  onFollowChange,
  children,
}: Omit<Props, "onClose" | "userId"> & { userId: string }) {
  const [card, setCard] = useState<Portfolio | null | undefined>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    profileCardAction(userId)
      .then((data) => {
        if (active) setCard(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [userId]);
  if (failed || card === null)
    return (
      <DialogHeader>
        <DialogTitle>Profile unavailable</DialogTitle>
        <DialogDescription>
          {failed
            ? "The profile could not be loaded. Try again later."
            : "This student is no longer visible to you."}
        </DialogDescription>
      </DialogHeader>
    );
  if (!card)
    return (
      <DialogHeader aria-busy="true">
        <DialogTitle>Loading profile…</DialogTitle>
        <DialogDescription className="sr-only">
          Loading student achievements and activity
        </DialogDescription>
        <Skeleton className="h-40 w-full" />
      </DialogHeader>
    );
  return (
    <StudentProfile initial={card} onFollowChange={onFollowChange}>
      {children}
    </StudentProfile>
  );
}

export function StudentProfile({
  initial,
  fullPage = false,
  onFollowChange,
  children,
}: Pick<Props, "onFollowChange" | "children"> & { initial: Portfolio; fullPage?: boolean }) {
  const [card, setCard] = useState(initial);
  const [pending, start] = useTransition();
  const Heading = fullPage ? "h1" : DialogTitle;
  const Description = fullPage ? "p" : DialogDescription;
  const days = (count: number) => count + (count === 1 ? " day" : " days");
  return (
    <>
      <div
        className={
          fullPage ? "flex flex-wrap items-center gap-4" : "flex flex-wrap items-center gap-3 pr-8"
        }
      >
        <Avatar className={fullPage ? "size-16 sm:size-20" : "size-14"}>
          <AvatarFallback className="text-lg">{initials(card.display_name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1 space-y-1 text-left">
          <Heading
            className={
              fullPage
                ? "text-2xl sm:text-3xl tracking-tight font-semibold break-words"
                : "text-xl break-words"
            }
          >
            {card.display_name ?? "Student"}
          </Heading>
          <Description className="text-sm text-muted-foreground">
            Level {card.level} · {card.xp.toLocaleString("en-IN")} XP
          </Description>
        </div>
        {card.canFollow && (
          <Button
            size="sm"
            variant={card.following ? "outline" : "default"}
            disabled={pending}
            onClick={() => {
              start(async () => {
                const next = !card.following;
                if (await followAction(card.user_id, next)) {
                  setCard({
                    ...card,
                    following: next,
                    followers:
                      card.followers === null ? null : Math.max(0, card.followers + (next ? 1 : -1)),
                  });
                  onFollowChange?.(card.user_id, next);
                } else toast.error("Could not update following.");
              });
            }}
          >
            {card.following ? "Following" : "Follow"}
          </Button>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-4 rounded-xl bg-muted/60 p-4 sm:grid-cols-4">
        {Object.entries({
          "Current streak": days(card.current_streak),
          "Best streak": days(card.longest_streak),
          Followers: card.followers,
          Following: card.followingCount,
        }).map(([key, value]) => (
          <div key={key}>
            <dt className="text-xs text-muted-foreground">{key}</dt>
            <dd className="mt-1 text-lg font-semibold tabular-nums">{value ?? "—"}</dd>
          </div>
        ))}
      </dl>
      {children}
      <StudentPortfolio card={card} />
    </>
  );
}
