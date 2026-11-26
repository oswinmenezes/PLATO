"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Spinner } from "@/components/ui/spinner";

const BOARDS = [
  ["overall", "Overall"],
  ["weekly", "This week"],
  ["org", "My college"],
  ["following", "Following"],
] as const;
const METRICS = [
  ["xp", "XP"],
  ["current_streak", "Current streak"],
  ["longest_streak", "Longest streak"],
] as const;

export function BoardControls({ board, metric }: { board: string; metric: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const go = (key: string, value: string) =>
    start(() => {
      const next = new URLSearchParams(params);
      next.set(key, value);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    });

  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
      <Tabs value={board} onValueChange={(v) => go("board", v)}>
        <TabsList className="w-full sm:w-fit">
          {BOARDS.map(([v, l]) => (
            <TabsTrigger key={v} value={v}>
              {l}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <Tabs value={metric} onValueChange={(v) => go("metric", v)} className="lg:ml-auto">
        <TabsList className="w-full sm:w-fit">
          {METRICS.map(([v, l]) => (
            <TabsTrigger key={v} value={v}>
              {l}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {pending && <Spinner className="self-center" aria-label="Loading board" />}
    </div>
  );
}
