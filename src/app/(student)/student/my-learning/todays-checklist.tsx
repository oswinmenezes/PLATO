"use client";

import { ArrowRightIcon, ArrowUpRightIcon, CircleCheckIcon, ListChecksIcon, SparklesIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "cn";
import { showXpGain } from "@/components/xp-gain";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  CHECKLIST_PACES,
  type ChecklistItem,
  type ChecklistPace,
} from "@/modules/planner/checklist-plan";
import {
  completeChecklistLessonAction,
  completeChecklistPlanTaskAction,
  completeSuggestionAction,
  setChecklistPaceAction,
} from "./actions";

const PACE_LABEL: Record<ChecklistPace, string> = {
  30: "Light · 30m",
  60: "Steady · 60m",
  90: "Deep · 90m",
};

/** Today's tasks: every finished item earns capped XP; roadmap lessons also advance the roadmap. */
export function TodaysChecklist({
  items,
  pace,
  planTitle,
  planDay,
}: {
  items: ChecklistItem[];
  pace: ChecklistPace;
  planTitle?: string;
  planDay?: string;
}) {
  const router = useRouter();
  const [optimisticDone, setOptimisticDone] = useState<Record<string, boolean>>({});
  const [optimisticPace, setOptimisticPace] = useState<ChecklistPace | null>(null);
  const [gained, setGained] = useState<Record<string, number>>({});
  const [pending, start] = useTransition();

  const rows = items.map((item) => ({
    ...item,
    done: item.done || optimisticDone[item.key] === true,
  }));
  const currentPace = optimisticPace ?? pace;

  const doneCount = rows.filter((row) => row.done).length;
  const minutesLeft = rows.filter((row) => !row.done).reduce((sum, row) => sum + row.estMinutes, 0);
  const percent = rows.length ? Math.round((doneCount / rows.length) * 100) : 0;

  function complete(item: ChecklistItem, checked: boolean) {
    if (!checked || item.done) return;
    setOptimisticDone((current) => ({ ...current, [item.key]: true }));

    start(async () => {
      const result = item.lessonId
        ? await completeChecklistLessonAction(item.lessonId)
        : item.planTaskId
          ? await completeChecklistPlanTaskAction({
              planId: item.planTaskId.slice(0, item.planTaskId.indexOf(":")),
              taskId: item.planTaskId.slice(item.planTaskId.indexOf(":") + 1),
            })
          : item.suggestionId
            ? await completeSuggestionAction(item.suggestionId)
            : null;
      if (!result) return;
      if (!result.ok) {
        setOptimisticDone((current) => {
          const next = { ...current };
          delete next[item.key];
          return next;
        });
        toast.error(result.message);
        return;
      }
      if (result.result.xpAwarded > 0) {
        setGained((current) => ({ ...current, [item.key]: result.result.xpAwarded }));
        showXpGain(result.result.xpAwarded, result.result.xpTotal);
      }
      router.refresh();
    });
  }

  function choosePace(next: ChecklistPace) {
    if (next === currentPace) return;
    const previous = currentPace;
    setOptimisticPace(next);
    start(async () => {
      const ok = await setChecklistPaceAction(next);
      if (!ok) {
        setOptimisticPace(previous);
        toast.error("Could not save your time. Please try again.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ListChecksIcon className="size-5 text-primary" />
          Today&apos;s checklist
        </CardTitle>
        <CardDescription>
          {planTitle
            ? `${planDay ? `Next tasks from your plan “${planTitle}”, planned for ${planDay}` : `Today's tasks from your plan “${planTitle}”`}. Tick what you finish to earn XP; roadmap lessons also move your roadmap forward.`
            : "Plato built this from your roadmap, weak topics and the time and pace you chose for today. Tick a finished task to earn XP and move your roadmap forward."}{" "}
          Suggestions you accept after a mock interview appear here too; finishing them pays no extra XP.
        </CardDescription>
        <CardAction className="flex flex-wrap items-center justify-end gap-1">
          {planTitle ? (
            <Button asChild size="sm" variant="outline">
              <Link href="/student/planner">
                View plan
                <ArrowUpRightIcon />
              </Link>
            </Button>
          ) : (
            <>
              <span className="mr-1 text-xs text-muted-foreground">My time &amp; pace</span>
              {CHECKLIST_PACES.map((minutes) => (
                <Button
                  key={minutes}
                  type="button"
                  size="xs"
                  variant={currentPace === minutes ? "default" : "outline"}
                  onClick={() => choosePace(minutes)}
                  disabled={pending}
                >
                  {PACE_LABEL[minutes]}
                </Button>
              ))}
            </>
          )}
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">
            {doneCount} of {rows.length} done · about {minutesLeft} min left
          </span>
          <span className="shrink-0 font-medium tabular-nums">{percent}%</span>
        </div>
        <Progress value={percent} aria-label="Today's checklist progress" />

        {rows.length === 0 ? (
          <div className="flex flex-col gap-3 rounded-lg border border-dashed p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Build a plan or follow a roadmap and Plato will fill today&apos;s checklist for you.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/student/planner">
                  Build a plan
                  <ArrowRightIcon />
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/student/roadmap">
                  Browse roadmaps
                  <ArrowRightIcon />
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border">
            {rows.map((item) => {
              const xp = gained[item.key];
              return (
                <li
                  key={item.key}
                  className={cn("flex items-center gap-3 p-3", item.done && "bg-muted/40")}
                >
                  <Checkbox
                    id={`task-${item.key}`}
                    checked={item.done}
                    onCheckedChange={(value) => complete(item, value === true)}
                    disabled={pending || item.done}
                    aria-label={`Mark ${item.title} as finished`}
                  />
                  <div className="min-w-0 flex-1">
                    {/* shadcn's Checkbox is a button, so a <label for> cannot toggle it. */}
                    <button
                      type="button"
                      onClick={() => complete(item, !item.done)}
                      disabled={pending || item.done}
                      className={cn(
                        "block w-full cursor-pointer truncate text-left text-sm font-medium",
                        item.done && "text-muted-foreground line-through",
                      )}
                    >
                      {item.title}
                    </button>
                    <p className="truncate text-xs text-muted-foreground">{item.reason}</p>
                  </div>
                  {item.source === "interview" && (
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      Interview
                    </Badge>
                  )}
                  {xp ? (
                    <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-xp animate-pop">
                      <SparklesIcon className="size-3.5" aria-hidden />
                      +{xp} XP
                    </span>
                  ) : item.done ? (
                    <CircleCheckIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  ) : (
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {item.estMinutes} min
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
