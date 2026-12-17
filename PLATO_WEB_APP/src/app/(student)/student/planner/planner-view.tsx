"use client";

import {
  BriefcaseIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  ClipboardPenIcon,
  CalendarOffIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { createContext, use, useMemo, useState, useTransition } from "react";
import type { DayButton } from "react-day-picker";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Toggle } from "@/components/ui/toggle";
import { formatTime } from "@/lib/time";
import type { SavedPlan } from "@/modules/planner/plans";
import { planCoversDay } from "@/modules/planner/plan-timeline";
import { clearPlanDayAction } from "./actions";
import type { CalendarItem, CalendarKind } from "./items";
import { PlanTaskRow } from "./plan-task-row";

const KINDS: Record<CalendarKind, { label: string; icon: LucideIcon; dot: string; text: string }> = {
  assessment: { label: "Assessments & interviews", icon: ClipboardPenIcon, dot: "bg-destructive", text: "text-destructive" },
  my_event: { label: "My events", icon: CalendarCheckIcon, dot: "bg-primary", text: "text-primary" },
  job_deadline: { label: "Job deadlines", icon: BriefcaseIcon, dot: "bg-chart-2", text: "text-chart-2" },
  open_event: { label: "Other events", icon: CalendarDaysIcon, dot: "bg-muted-foreground", text: "text-muted-foreground" },
};
const ORDER: CalendarKind[] = ["assessment", "my_event", "job_deadline", "open_event"];

const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dateOf = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** Day cells read their events and study tasks from stable contexts, so focus is kept. */
const DayItems = createContext<Map<string, CalendarItem[]>>(new Map());
const StudyDays = createContext<Map<string, number>>(new Map());

function DayWithDots(props: React.ComponentProps<typeof DayButton>) {
  const day = keyOf(props.day.date);
  const list = use(DayItems).get(day) ?? [];
  const kinds = ORDER.filter((k) => list.some((i) => i.kind === k));
  const studyTasks = use(StudyDays).get(day) ?? 0;
  return (
    <CalendarDayButton {...props}>
      {props.children}
      {(kinds.length > 0 || studyTasks > 0) && (
        <span className="flex gap-0.5" aria-hidden>
          {studyTasks > 0 && <span className="size-1.5 rounded-full bg-foreground" />}
          {kinds.map((k) => (
            <span key={k} className={cn("size-1.5 rounded-full opacity-100!", KINDS[k].dot)} />
          ))}
        </span>
      )}
      {(list.length > 0 || studyTasks > 0) && (
        <span className="sr-only">
          , {list.length + studyTasks} item{list.length + studyTasks === 1 ? "" : "s"}
        </span>
      )}
    </CalendarDayButton>
  );
}

export function PlannerView({
  items,
  today,
  tz,
  plans,
  onPlanSaved,
}: {
  items: CalendarItem[];
  today: string;
  tz: string;
  plans: SavedPlan[];
  onPlanSaved: (saved: SavedPlan) => void;
}) {
  const [shown, setShown] = useState<Record<CalendarKind, boolean>>({
    assessment: true,
    my_event: true,
    job_deadline: true,
    open_event: false,
  });
  const [selected, setSelected] = useState<Date>(dateOf(today));
  const [clearing, startClear] = useTransition();
  const [clearError, setClearError] = useState<string | null>(null);

  const visible = useMemo(() => items.filter((i) => shown[i.kind]), [items, shown]);
  const byDay = useMemo(() => {
    const m = new Map<string, CalendarItem[]>();
    for (const i of visible) m.set(i.day, [...(m.get(i.day) ?? []), i]);
    return m;
  }, [visible]);
  const studyDays = useMemo(() => {
    const m = new Map<string, number>();
    for (const saved of plans) {
      for (const day of saved.plan.days) {
        if (day.tasks.length > 0) m.set(day.day, day.tasks.length);
      }
    }
    return m;
  }, [plans]);

  const selectedKey = keyOf(selected);
  const dayItems = byDay.get(selectedKey) ?? [];
  const selectedPlan = plans.find((saved) => planCoversDay(saved.request, selectedKey)) ?? null;
  const dayTasks = selectedPlan?.plan.days.find((day) => day.day === selectedKey)?.tasks ?? [];
  const upcoming = visible.filter((i) => i.day >= today).slice(0, 12);

  function clearDay() {
    if (!selectedPlan) return;
    setClearError(null);
    startClear(async () => {
      const result = await clearPlanDayAction({ planId: selectedPlan.id, day: selectedKey });
      if (!result.ok) {
        setClearError(result.message);
        return;
      }
      onPlanSaved(result.saved);
      toast.success("Unfinished tasks moved to later study days.");
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <div className="flex flex-col gap-4">
        <Card className="w-full">
          <CardContent className="flex justify-center px-2 sm:px-4">
            <DayItems value={byDay}>
              <StudyDays value={studyDays}>
                <Calendar
                  mode="single"
                  required
                  selected={selected}
                  onSelect={setSelected}
                  defaultMonth={selected}
                  className="w-full p-0 [--cell-size:--spacing(10)] sm:[--cell-size:--spacing(12)]"
                  classNames={{ root: "w-full" }}
                  components={{ DayButton: DayWithDots }}
                />
              </StudyDays>
            </DayItems>
          </CardContent>
        </Card>
        <div className="flex flex-col gap-2" role="group" aria-label="Show on calendar">
          <span className="text-sm font-medium">Show</span>
          <div className="flex flex-wrap gap-2">
            {ORDER.map((k) => {
              const { label, icon: Icon, dot } = KINDS[k];
              return (
                <Toggle
                  key={k}
                  variant="outline"
                  size="sm"
                  pressed={shown[k]}
                  onPressedChange={(v) => setShown((s) => ({ ...s, [k]: v }))}
                  className="data-[state=off]:text-muted-foreground"
                >
                  <span className={cn("size-2 rounded-full", shown[k] ? dot : "bg-border")} aria-hidden />
                  <Icon />
                  {label}
                </Toggle>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">A solid dot marks study work in your plans.</p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>
              {new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" }).format(selected)}
              {selectedKey === today && <span className="text-muted-foreground"> · Today</span>}
            </CardTitle>
            {dayTasks.length > 0 && selectedKey >= today && !selectedPlan?.request.unavailableDates.includes(selectedKey) && (
              <CardAction>
                <Button type="button" size="sm" variant="outline" onClick={clearDay} disabled={clearing}>
                  <CalendarOffIcon />
                  {clearing ? "Rescheduling…" : "Clear day"}
                </Button>
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {dayTasks.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">Study plan</p>
                <ul className="flex flex-col divide-y rounded-lg border">
                  {dayTasks.map((task) => (
                    <PlanTaskRow key={task.id} task={task} />
                  ))}
                </ul>
                {selectedKey >= today && !selectedPlan?.request.unavailableDates.includes(selectedKey) && (
                  <p className="text-xs text-muted-foreground">
                    Clear day moves unfinished tasks to later study days and may extend your plan.
                  </p>
                )}
              </div>
            )}
            {dayItems.length === 0 && dayTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing on this day.</p>
            ) : (
              <ItemList items={dayItems} tz={tz} showDate={false} />
            )}
            {clearError && <p role="alert" className="text-sm text-destructive">{clearError}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Coming up</CardTitle>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing scheduled yet. Register for events and apply to jobs to fill your planner.</p>
            ) : (
              <ItemList items={upcoming} tz={tz} showDate />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ItemList({ items, tz, showDate }: { items: CalendarItem[]; tz: string; showDate: boolean }) {
  const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
  return (
    <ul className="flex flex-col divide-y">
      {items.map((i) => {
        const { label, icon: Icon, text } = KINDS[i.kind];
        return (
          <li key={i.key}>
            <Link href={i.href} className="flex items-start gap-3 py-2.5 hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">
              <Icon className={cn("mt-0.5 size-4 shrink-0", text)} aria-label={label} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{i.title}</span>
                <span className="block truncate text-sm text-muted-foreground">{i.detail}</span>
              </span>
              <span className="shrink-0 text-right text-sm text-muted-foreground tabular-nums">
                {showDate && <span className="block">{dateFmt.format(dateOf(i.day))}</span>}
                {formatTime(i.at, tz)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
