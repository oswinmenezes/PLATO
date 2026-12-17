"use client";

import { BriefcaseIcon, CalendarCheckIcon, CalendarDaysIcon, ClipboardPenIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { createContext, use, useMemo, useState } from "react";
import type { DayButton } from "react-day-picker";
import { cn } from "cn";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Toggle } from "@/components/ui/toggle";
import { formatTime } from "@/lib/time";
import type { CalendarItem, CalendarKind } from "./items";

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

/** Day cells read the items for their date from here (a stable component, so focus is kept). */
const DayItems = createContext<Map<string, CalendarItem[]>>(new Map());

function DayWithDots(props: React.ComponentProps<typeof DayButton>) {
  const list = use(DayItems).get(keyOf(props.day.date)) ?? [];
  const kinds = ORDER.filter((k) => list.some((i) => i.kind === k));
  return (
    <CalendarDayButton {...props}>
      {props.children}
      {kinds.length > 0 && (
        <span className="flex gap-0.5" aria-hidden>
          {kinds.map((k) => (
            <span key={k} className={cn("size-1.5 rounded-full opacity-100!", KINDS[k].dot)} />
          ))}
        </span>
      )}
      {list.length > 0 && <span className="sr-only">, {list.length} item{list.length === 1 ? "" : "s"}</span>}
    </CalendarDayButton>
  );
}

export function CalendarView({ items, today, tz }: { items: CalendarItem[]; today: string; tz: string }) {
  const [shown, setShown] = useState<Record<CalendarKind, boolean>>({
    assessment: true,
    my_event: true,
    job_deadline: true,
    open_event: false,
  });
  const [selected, setSelected] = useState<Date>(dateOf(today));
  const visible = useMemo(() => items.filter((i) => shown[i.kind]), [items, shown]);
  const byDay = useMemo(() => {
    const m = new Map<string, CalendarItem[]>();
    for (const i of visible) m.set(i.day, [...(m.get(i.day) ?? []), i]);
    return m;
  }, [visible]);
  const selectedKey = keyOf(selected);
  const dayItems = byDay.get(selectedKey) ?? [];
  const upcoming = visible.filter((i) => i.day >= today).slice(0, 12);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <div className="flex flex-col gap-4">
        <Card className="w-full">
          <CardContent className="flex justify-center px-2 sm:px-4">
            <DayItems value={byDay}>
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
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>
              {new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" }).format(selected)}
              {selectedKey === today && <span className="text-muted-foreground"> · Today</span>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dayItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing on this day.</p>
            ) : (
              <ItemList items={dayItems} tz={tz} showDate={false} />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Coming up</CardTitle>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing scheduled yet. Register for events and apply to jobs to fill your calendar.</p>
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
