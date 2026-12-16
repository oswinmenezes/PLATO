"use client";

import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  ClipboardCheckIcon,
  ClockIcon,
  ExternalLinkIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "cn";
import { VerifiedTick } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { LessonSummary, Milestone } from "@/modules/roadmap/service";
import { LearnedButton } from "./learned-button";

export const minutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`);

function StateIcon({ lesson }: { lesson: LessonSummary }) {
  if (lesson.progress === "check") return <VerifiedTick className="size-4 shrink-0" aria-label="Check passed" />;
  if (lesson.progress === "self") return <CircleCheckIcon className="size-4 shrink-0 text-primary" aria-label="Learned" />;
  if (lesson.mastery === "weak") return <CircleAlertIcon className="size-4 shrink-0 text-destructive" aria-label="Needs revision" />;
  if (lesson.optional) return <CircleDashedIcon className="size-4 shrink-0 text-muted-foreground" aria-label="Optional" />;
  return null;
}

export function Legend() {
  const items = [
    { icon: <CircleCheckIcon className="size-4 text-primary" />, label: "Learned" },
    { icon: <VerifiedTick className="size-4" />, label: "Check passed (+XP)" },
    { icon: <CircleAlertIcon className="size-4 text-destructive" />, label: "Needs revision" },
    { icon: <CircleDashedIcon className="size-4 text-muted-foreground" />, label: "Optional" },
  ];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.icon}
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** The roadmap as a path: milestones on a line, topics as nodes. */
export function RoadmapPath({ milestones }: { milestones: Milestone[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const all = milestones.flatMap((m) => m.lessons);
  const open = all.find((l) => l.id === openId) ?? null;

  return (
    <>
      <ol className="relative flex flex-col">
        {milestones.map((m, i) => {
          const complete = m.done === m.lessons.length;
          return (
            <li key={m.id} className="relative flex gap-4 pb-8 last:pb-0">
              {i < milestones.length - 1 && <span aria-hidden className="absolute top-10 bottom-0 left-5 w-px -translate-x-1/2 bg-border" />}
              <span
                className={cn(
                  "z-10 flex size-10 shrink-0 items-center justify-center rounded-full border-2 font-semibold tabular-nums",
                  complete ? "border-primary bg-primary text-primary-foreground" : "border-primary/40 bg-background text-primary",
                )}
              >
                {complete ? <CircleCheckIcon className="size-5" aria-label="Milestone complete" /> : m.position}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-3 pt-1.5">
                <div>
                  <h2 className="font-semibold">
                    {m.title}{" "}
                    <span className="text-sm font-normal text-muted-foreground tabular-nums">
                      · {m.done}/{m.lessons.length}
                    </span>
                  </h2>
                  <p className="text-sm text-muted-foreground">{m.description}</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {m.lessons.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setOpenId(l.id)}
                      className={cn(
                        "flex items-center gap-3 rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary/60 hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                        l.optional && !l.progress && "border-dashed",
                        l.progress === "self" && "border-primary/50 bg-primary/5",
                        l.progress === "check" && "border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{l.title}</span>
                        <span className={cn("flex items-center gap-1 text-xs", l.progress === "check" ? "text-primary-foreground/80" : "text-muted-foreground")}>
                          <ClockIcon className="size-3" />
                          {minutes(l.estMinutes)} · {l.subtopics.length} subtopics
                        </span>
                      </span>
                      <StateIcon lesson={l} />
                    </button>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <Sheet open={Boolean(open)} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2 pr-6">
                  {open.title}
                  <StateIcon lesson={open} />
                </SheetTitle>
                <SheetDescription>{open.summary}</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-6 px-4">
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ClockIcon className="size-4" />
                  About {minutes(open.estMinutes)} of study{open.optional ? " · optional" : ""}
                </p>
                <section>
                  <h3 className="mb-2 text-sm font-medium">What to learn</h3>
                  <ul className="flex flex-col gap-1.5">
                    {open.subtopics.map((s) => (
                      <li key={s} className="flex gap-2 text-sm">
                        <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                        {s}
                      </li>
                    ))}
                  </ul>
                </section>
                {open.resources.length > 0 && (
                  <section>
                    <h3 className="mb-2 text-sm font-medium">Free resources</h3>
                    <ul className="flex flex-col gap-1.5 text-sm">
                      {open.resources.map((r) => (
                        <li key={r.url}>
                          <a href={r.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 underline-offset-4 hover:underline">
                            <ExternalLinkIcon className="size-4 shrink-0 text-muted-foreground" />
                            {r.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
              <SheetFooter className="gap-2">
                <LearnedButton lessonId={open.id} progress={open.progress} />
                <Button asChild variant="outline">
                  <Link href={`/student/roadmap/${open.id}`}>
                    <ClipboardCheckIcon />
                    Open topic and test yourself
                  </Link>
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
