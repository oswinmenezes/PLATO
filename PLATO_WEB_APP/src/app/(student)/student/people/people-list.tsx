"use client";

import {
  ChevronRightIcon,
  FlameIcon,
  TrophyIcon,
  UserCheckIcon,
  UserPlusIcon,
  UserSearchIcon,
} from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import type { Person } from "@/modules/gamification/discovery";
import { followAction } from "../leaderboard/actions";
import { initials } from "@/components/student-profile-dialog";

export function PeopleList({
  results,
  query,
  canFollow,
}: {
  results: Person[];
  query: string;
  canFollow: boolean;
}) {
  const [followed, setFollowed] = useState<Record<string, boolean>>({});

  if (results.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UserSearchIcon />
          </EmptyMedia>
          <EmptyTitle>No students found</EmptyTitle>
          <EmptyDescription>
            {query.trim()
              ? `Nobody matches “${query.trim()}”. Try another name.`
              : "No students are visible yet. Students can turn on visibility from their profile."}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Students">
        {results.map((person) => (
          <PersonCard
            key={person.user_id}
            person={person}
            canFollow={canFollow}
            following={followed[person.user_id] ?? person.following}
            onFollowChange={(value) => setFollowed((state) => ({ ...state, [person.user_id]: value }))}
          />
        ))}
      </ul>
    </>
  );
}

function PersonCard({
  person,
  following,
  canFollow,
  onFollowChange,
}: {
  person: Person;
  canFollow: boolean;
  following: boolean;
  onFollowChange: (value: boolean) => void;
}) {
  const [pending, start] = useTransition();
  const name = person.display_name ?? "Student";

  return (
    <li className="group flex flex-col gap-4 rounded-xl border bg-card p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md">
      <Link
        href={`/people/${person.user_id}`}
        prefetch={false}
        className="flex cursor-pointer items-center gap-3 rounded-lg text-left focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        aria-label={`Open ${name}'s profile`}
      >
        <Avatar className="size-12">
          <AvatarFallback className="text-base font-semibold">
            {initials(person.display_name)}
          </AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{name}</span>
          <span className="text-xs text-muted-foreground">
            Level {person.level} · {person.xp.toLocaleString("en-IN")} XP
          </span>
        </span>
        <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
      </Link>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
          <TrophyIcon className="size-3.5 text-xp" />
          {person.rank ? "#" + person.rank + " overall" : "Unranked"}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
          <FlameIcon className="size-3.5 text-xp" />
          {person.current_streak} day streak
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
          <TrophyIcon className="size-3.5 text-xp" />
          {person.longest_streak} best
        </span>
      </div>

      <div className="mt-auto flex flex-wrap gap-2">
        <Button variant="outline" className="flex-1" asChild>
          <Link href={`/people/${person.user_id}`} prefetch={false}>
            View profile
          </Link>
        </Button>
        {canFollow && (
          <Button
            variant={following ? "outline" : "default"}
            className="flex-1"
            disabled={pending}
            onClick={() => {
              const next = !following;
              start(async () => {
                const ok = await followAction(person.user_id, next);
                if (ok) {
                  onFollowChange(next);
                  toast.success(next ? `Following ${name}` : `Unfollowed ${name}`);
                } else {
                  toast.error("Could not update. Please try again.");
                }
              });
            }}
            aria-label={following ? `Unfollow ${name}` : `Follow ${name}`}
          >
            {pending ? <Spinner /> : following ? <UserCheckIcon /> : <UserPlusIcon />}
            {following ? "Following" : "Follow"}
          </Button>
        )}
      </div>
    </li>
  );
}
