"use client";

import {
  CodeXmlIcon,
  FlameIcon,
  GitCommitHorizontalIcon,
  StarIcon,
  TrophyIcon,
  type LucideIcon,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BOARD_LABELS,
  BOARDS,
  METRIC_LABELS,
  METRICS,
  type Board,
  type Metric,
} from "@/modules/gamification/metrics";

const METRIC_ICON: Record<Metric, LucideIcon> = {
  xp: StarIcon,
  current_streak: FlameIcon,
  longest_streak: TrophyIcon,
  dsa: CodeXmlIcon,
  github_contributions: GitCommitHorizontalIcon,
  github_stars: StarIcon,
};

export function BoardControls({ board, metric }: { board: Board; metric: Metric }) {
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
    <div className="flex flex-col gap-3">
      <Tabs value={board} onValueChange={(v) => go("board", v)}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 sm:w-fit" aria-label="Choose board">
          {BOARDS.map((value) => (
            <TabsTrigger key={value} value={value} className="h-8 flex-none px-3">
              {BOARD_LABELS[value]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Tabs value={metric} onValueChange={(v) => go("metric", v)}>
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 sm:w-fit" aria-label="Choose metric">
            {METRICS.map((value) => {
              const Icon = METRIC_ICON[value];
              return (
                <TabsTrigger key={value} value={value} className="h-8 flex-none px-3">
                  <Icon className="size-3.5" />
                  {METRIC_LABELS[value]}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
        {pending && <Spinner className="self-center" aria-label="Loading board" />}
      </div>
    </div>
  );
}
