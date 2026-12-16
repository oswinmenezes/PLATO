"use client";

import {
  ArrowUpRightIcon,
  CalendarDaysIcon,
  CalendarOffIcon,
  InfoIcon,
  PencilIcon,
  PlusIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { cn } from "cn";
import { AiGeneratedBadge } from "@/components/status-badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TextAreaField, TextField } from "@/components/form-field";
import type { PlanRequest } from "@/modules/ai/study-plan-schema";
import type { SavedPlan } from "@/modules/planner/plans";
import { generatePlanAction, replanPlanAction } from "./actions";
import { PlanTaskRow } from "./plan-task-row";

const MINUTE_PRESETS = [30, 45, 60, 90] as const;

export type PlanOption = { slug: string; title: string; lessons: number; hours: number };

type EditDraft = PlanRequest & {
  title: string;
  summary: string;
  awayDate: string;
};

/** One month from a YYYY-MM-DD day, clamped to the target month's length. */
function plusMonth(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const first = new Date(Date.UTC(y, m, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10);
}

function formatDay(day: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}

function formatMinutes(minutes: number): string {
  return minutes >= 60 ? `${(minutes / 60).toFixed(1).replace(/\.0$/, "")}h` : `${minutes} min`;
}

/** Form-driven study plans: the student sets constraints, the LLM builds the plan. */
export function PlanBuilder({
  roadmaps,
  defaultSlug,
  today,
  configured,
  plans,
  onPlanSaved,
}: {
  roadmaps: PlanOption[];
  defaultSlug: string;
  today: string;
  configured: boolean;
  plans: SavedPlan[];
  onPlanSaved: (saved: SavedPlan) => void;
}) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [roadmapSlug, setRoadmapSlug] = useState<string | null>(defaultSlug || null);
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [startDate, setStartDate] = useState(today);
  const [finishBy, setFinishBy] = useState(() => plusMonth(today));
  const [unavailableDates, setUnavailableDates] = useState<string[]>([]);
  const [awayDate, setAwayDate] = useState("");
  const [suggestions, setSuggestions] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editPending, startEdit] = useTransition();

  const active = plans.find((plan) => plan.id === activeId) ?? null;
  const plan = active?.plan ?? null;

  function resetToNew() {
    setActiveId(null);
    setRoadmapSlug(defaultSlug || null);
    setDailyMinutes(30);
    setStartDate(today);
    setFinishBy(plusMonth(today));
    setUnavailableDates([]);
    setAwayDate("");
    setSuggestions("");
    setError(null);
    setEditing(false);
    setOpen(true);
  }

  function openPlan(saved: SavedPlan) {
    setActiveId(saved.id);
    setRoadmapSlug(saved.request.roadmapSlug);
    setDailyMinutes(saved.request.dailyMinutes);
    setStartDate(saved.request.startDate);
    setFinishBy(saved.request.finishBy);
    setUnavailableDates(saved.request.unavailableDates);
    setAwayDate("");
    setSuggestions(saved.request.suggestions);
    setError(null);
    setEditing(false);
    setOpen(true);
  }

  function addAwayDay() {
    if (!awayDate) return;
    if (awayDate < startDate || awayDate > finishBy) {
      setError("Choose a day off inside the plan period.");
      return;
    }
    setError(null);
    setUnavailableDates((current) =>
      current.includes(awayDate) ? current : [...current, awayDate].sort(),
    );
    setAwayDate("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (finishBy <= startDate) {
      setError("The finish date must be after the start date.");
      return;
    }
    start(async () => {
      const result = await generatePlanAction({
        roadmapSlug,
        dailyMinutes,
        startDate,
        finishBy,
        unavailableDates,
        suggestions,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onPlanSaved(result.saved);
      setActiveId(result.saved.id);
    });
  }

  function startEditing() {
    if (!active) return;
    setEditError(null);
    setDraft({
      ...active.request,
      title: active.plan.title,
      summary: active.plan.summary,
      awayDate: "",
    });
    setEditing(true);
  }

  function patchDraft(patch: Partial<EditDraft>) {
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  function addEditAwayDay() {
    if (!draft?.awayDate) return;
    if (draft.awayDate < draft.startDate || draft.awayDate > draft.finishBy) {
      setEditError("Choose a day off inside the plan period.");
      return;
    }
    setEditError(null);
    patchDraft({
      unavailableDates: [...new Set([...draft.unavailableDates, draft.awayDate])].sort(),
      awayDate: "",
    });
  }

  function saveEdit() {
    if (!active || !draft) return;
    setEditError(null);
    if (!draft.title.trim()) {
      setEditError("Give the plan a title.");
      return;
    }
    if (!Number.isFinite(draft.dailyMinutes) || draft.dailyMinutes < 10 || draft.dailyMinutes > 480) {
      setEditError("Choose between 10 and 480 minutes per day.");
      return;
    }
    if (draft.finishBy <= draft.startDate) {
      setEditError("The finish date must be after the start date.");
      return;
    }
    if (draft.suggestions.length > 1000) {
      setEditError("Keep the change request under 1000 characters.");
      return;
    }
    startEdit(async () => {
      const request: PlanRequest = {
        roadmapSlug: draft.roadmapSlug,
        dailyMinutes: draft.dailyMinutes,
        startDate: draft.startDate,
        finishBy: draft.finishBy,
        unavailableDates: draft.unavailableDates,
        suggestions: draft.suggestions,
      };
      const result = await replanPlanAction({
        planId: active.id,
        title: draft.title,
        summary: draft.summary,
        request,
      });
      if (!result.ok) {
        setEditError(result.message);
        return;
      }
      onPlanSaved(result.saved);
      setEditing(false);
      toast.success("Plan replanned");
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {!open ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">{plans.length > 0 ? "Study plans" : "Build a study plan"}</p>
              <p className="text-sm text-muted-foreground">
                {plans.length > 0
                  ? `${plans.length} saved plan${plans.length === 1 ? "" : "s"}. Each timeline holds one plan.`
                  : "Set your daily time, finish date and habits. Plato writes the plan."}
              </p>
            </div>
            <Button type="button" onClick={resetToNew}>
              <PlusIcon />
              Create plan
            </Button>
          </CardContent>
          {plans.length > 0 && (
            <CardContent className="flex flex-wrap gap-2 border-t pt-4">
              {plans.map((saved) => (
                <Button
                  key={saved.id}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openPlan(saved)}
                >
                  <CalendarDaysIcon />
                  {formatDay(saved.request.startDate)} – {formatDay(saved.request.finishBy)}
                </Button>
              ))}
            </CardContent>
          )}
        </Card>
      ) : active && plan ? (
        <Card>
          <CardHeader className="flex flex-col gap-4 border-b">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="break-words text-xl">{plan.title}</CardTitle>
                  <AiGeneratedBadge />
                </div>
                <CardDescription>{plan.summary}</CardDescription>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {!editing && (
                  <Button type="button" size="sm" variant="outline" onClick={startEditing}>
                    <PencilIcon />
                    Edit
                  </Button>
                )}
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Close planner"
                  onClick={() => setOpen(false)}
                >
                  <XIcon />
                </Button>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: "Period", value: `${formatDay(plan.startDate)} – ${formatDay(plan.finishBy)}` },
                { label: "Study days", value: String(plan.days.length) },
                { label: "Tasks", value: String(plan.taskCount) },
                { label: "Total time", value: formatMinutes(plan.totalMinutes) },
                { label: "Daily budget", value: formatMinutes(plan.dailyMinutes) },
                { label: "Days off", value: String(plan.unavailableDates.length) },
              ].map((stat) => (
                <div key={stat.label} className="rounded-lg border bg-muted/30 px-3 py-2">
                  <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    {stat.label}
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {editing && draft ? (
              <div className="flex flex-col gap-4">
                <div className="flex gap-2 rounded-lg border bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
                  <SparklesIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <p>
                    Saving asks Plato to rebuild every day and task around these choices. The plan keeps its
                    saved place on your calendar.
                  </p>
                </div>
                {!configured && (
                  <p role="alert" className="text-sm text-destructive">
                    Gemini is not configured on the server, so replanning cannot run yet.
                  </p>
                )}
                <TextField
                  name="edit-title"
                  label="Plan title"
                  value={draft.title}
                  onChange={(event) => patchDraft({ title: event.target.value })}
                />
                <TextAreaField
                  name="edit-summary"
                  label="Goal and summary"
                  value={draft.summary}
                  onChange={(event) => patchDraft({ summary: event.target.value })}
                  description="Plato uses this as the goal for the rebuilt plan."
                />
                <Field>
                  <FieldLabel htmlFor="edit-roadmap">Roadmap</FieldLabel>
                  <Select
                    value={draft.roadmapSlug ?? "none"}
                    onValueChange={(value) =>
                      patchDraft({ roadmapSlug: value === "none" ? null : value })
                    }
                    disabled={editPending}
                  >
                    <SelectTrigger id="edit-roadmap" className="w-full">
                      <SelectValue placeholder="Choose a roadmap or none" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No roadmap — habits and deadlines only</SelectItem>
                      {roadmaps.map((option) => (
                        <SelectItem key={option.slug} value={option.slug}>
                          {option.title} · {option.lessons} lessons
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <TextField
                  name="edit-daily-minutes"
                  label="Time per day (minutes)"
                  type="number"
                  min={10}
                  max={480}
                  step={5}
                  value={draft.dailyMinutes}
                  onChange={(event) => patchDraft({ dailyMinutes: Number(event.target.value) })}
                  description="Plato redistributes all tasks around this new budget."
                />
                <div className="-mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs text-muted-foreground">Quick pick</span>
                  {MINUTE_PRESETS.map((minutes) => (
                    <Button
                      key={minutes}
                      type="button"
                      size="xs"
                      variant={draft.dailyMinutes === minutes ? "default" : "outline"}
                      onClick={() => patchDraft({ dailyMinutes: minutes })}
                      disabled={editPending}
                    >
                      {minutes} min
                    </Button>
                  ))}
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <TextField
                    name="edit-start-date"
                    label="Start date"
                    type="date"
                    value={draft.startDate}
                    onChange={(event) => patchDraft({ startDate: event.target.value })}
                  />
                  <TextField
                    name="edit-finish-date"
                    label="Finish by"
                    type="date"
                    value={draft.finishBy}
                    onChange={(event) => patchDraft({ finishBy: event.target.value })}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <FieldLabel htmlFor="edit-away">Days you cannot study</FieldLabel>
                  <div className="flex gap-2">
                    <Input
                      id="edit-away"
                      aria-label="Day you cannot study"
                      type="date"
                      min={draft.startDate}
                      max={draft.finishBy}
                      value={draft.awayDate}
                      onChange={(event) => patchDraft({ awayDate: event.target.value })}
                      className="w-full flex-1"
                      disabled={editPending}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={addEditAwayDay}
                      disabled={editPending || !draft.awayDate}
                    >
                      <PlusIcon />
                      Add day
                    </Button>
                  </div>
                  {draft.unavailableDates.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {draft.unavailableDates.map((day) => (
                        <span
                          key={day}
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs"
                        >
                          <CalendarOffIcon className="size-3" aria-hidden />
                          {formatDay(day)}
                          <button
                            type="button"
                            className="cursor-pointer"
                            aria-label={`Remove day off ${day}`}
                            onClick={() =>
                              patchDraft({
                                unavailableDates: draft.unavailableDates.filter((d) => d !== day),
                              })
                            }
                            disabled={editPending}
                          >
                            <XIcon className="size-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <FieldDescription>Plato moves that day&apos;s work to the days you have.</FieldDescription>
                </div>
                <TextAreaField
                  name="edit-suggestions"
                  label="What should change?"
                  placeholder="e.g. stop DSA drills and focus on system design this month"
                  value={draft.suggestions}
                  onChange={(event) => patchDraft({ suggestions: event.target.value })}
                  description="This is a fresh instruction. Plato ignores the old day-by-day schedule and rebuilds it."
                />
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" onClick={saveEdit} disabled={editPending || !configured}>
                    <SparklesIcon />
                    {editPending ? "Replanning…" : "Save and replan"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setEditing(false)}
                    disabled={editPending}
                  >
                    Cancel
                  </Button>
                  {editError && <p role="alert" className="text-sm text-destructive">{editError}</p>}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {plan.notes.length > 0 && (
                  <div className="flex gap-2 rounded-lg border bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
                    <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <ul className="list-inside list-disc space-y-0.5">
                      {plan.notes.map((note, index) => (
                        <li key={`${note}-${index}`}>{note}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-medium">Day-by-day plan</h3>
                    <p className="text-xs text-muted-foreground">
                      Open a day to see exactly what Plato scheduled and why.
                    </p>
                  </div>
                  <Button asChild variant="link" size="sm" className="h-auto px-0">
                    <Link href="/student/my-learning">
                      See today&apos;s checklist
                      <ArrowUpRightIcon />
                    </Link>
                  </Button>
                </div>
                <Accordion
                  type="single"
                  collapsible
                  defaultValue={plan.days.find((day) => day.day === today)?.day ?? plan.days[0]?.day}
                  className="gap-2"
                >
                  {plan.days.map((day) => (
                    <AccordionItem
                      key={day.day}
                      value={day.day}
                      className="rounded-lg border px-3 last:border-b data-open:bg-muted/20"
                    >
                      <AccordionTrigger className="gap-2 px-0 py-3 hover:no-underline">
                        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-left">
                          <CalendarDaysIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                          <span className="font-medium">{formatDay(day.day)}</span>
                          {day.day === today && <Badge>Today</Badge>}
                          <span
                            className={cn(
                              "text-xs font-normal tabular-nums text-muted-foreground",
                              day.overBudget && "font-medium text-warning",
                            )}
                          >
                            {formatMinutes(day.minutes)} / {formatMinutes(plan.dailyMinutes)}
                            {day.overBudget ? " · over budget" : ""}
                          </span>
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="pb-3">
                        <ul className="divide-y rounded-md border bg-background">
                          {day.tasks.map((task) => (
                            <PlanTaskRow key={task.id} task={task} />
                          ))}
                        </ul>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SparklesIcon className="size-5 text-primary" />
                Build your study plan
              </CardTitle>
              <CardDescription>
                Tell Plato how much time you have, when you finish and anything you want to add. The LLM
                writes the day-by-day plan; Plato checks and formats it.
              </CardDescription>
              <CardAction>
                <div className="flex items-center gap-2">
                  {!configured && (
                    <span className="rounded border px-2 py-1 text-xs text-muted-foreground">
                      Gemini key not set on server
                    </span>
                  )}
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Close planner"
                    onClick={() => setOpen(false)}
                  >
                    <XIcon />
                  </Button>
                </div>
              </CardAction>
            </CardHeader>
            <CardContent>
              <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="plan-roadmap">Roadmap</FieldLabel>
                  <Select
                    value={roadmapSlug ?? "none"}
                    onValueChange={(value) => setRoadmapSlug(value === "none" ? null : value)}
                  >
                    <SelectTrigger id="plan-roadmap" className="w-full">
                      <SelectValue placeholder="Choose a roadmap or none" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No roadmap — habits and deadlines only</SelectItem>
                      {roadmaps.map((r) => (
                        <SelectItem key={r.slug} value={r.slug}>
                          {r.title} · {r.lessons} lessons
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription>Optional. Plato can plan without a roadmap.</FieldDescription>
                </Field>

                <TextField
                  name="dailyMinutes"
                  label="Time per day (minutes)"
                  type="number"
                  min={10}
                  max={480}
                  step={5}
                  value={dailyMinutes}
                  onChange={(event) => setDailyMinutes(Number(event.target.value))}
                  description="For example, 30 minutes a day."
                />
                <div className="-mt-2 flex flex-wrap items-center gap-1.5 md:col-span-2">
                  <span className="mr-1 text-xs text-muted-foreground">Quick pick</span>
                  {MINUTE_PRESETS.map((minutes) => (
                    <Button
                      key={minutes}
                      type="button"
                      size="xs"
                      variant={dailyMinutes === minutes ? "default" : "outline"}
                      onClick={() => setDailyMinutes(minutes)}
                      disabled={pending}
                    >
                      {minutes} min
                    </Button>
                  ))}
                </div>

                <TextField
                  name="startDate"
                  label="Start date"
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                />
                <TextField
                  name="finishBy"
                  label="Finish by"
                  type="date"
                  value={finishBy}
                  onChange={(event) => setFinishBy(event.target.value)}
                  description="Plato spreads the work across this period."
                />

                <div className="flex flex-col gap-2 md:col-span-2">
                  <FieldLabel htmlFor="plan-away">Days you cannot study</FieldLabel>
                  <div className="flex gap-2">
                    <Input
                      id="plan-away"
                      aria-label="Day you cannot study"
                      type="date"
                      min={startDate}
                      max={finishBy}
                      value={awayDate}
                      onChange={(event) => setAwayDate(event.target.value)}
                      className="w-full flex-1"
                    />
                    <Button type="button" variant="outline" onClick={addAwayDay} disabled={pending || !awayDate}>
                      <PlusIcon />
                      Add day
                    </Button>
                  </div>
                  {unavailableDates.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {unavailableDates.map((day) => (
                        <span
                          key={day}
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs"
                        >
                          <CalendarOffIcon className="size-3" aria-hidden />
                          {formatDay(day)}
                          <button
                            type="button"
                            className="cursor-pointer"
                            aria-label={`Remove day off ${day}`}
                            onClick={() => setUnavailableDates((current) => current.filter((d) => d !== day))}
                          >
                            <XIcon className="size-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <FieldDescription>Plato moves that day&apos;s work to the days you have.</FieldDescription>
                </div>

                <TextAreaField
                  name="suggestions"
                  label="Anything else to add?"
                  placeholder="e.g. solve a DSA question every day, or skip algebra on Friday"
                  value={suggestions}
                  onChange={(event) => setSuggestions(event.target.value)}
                  fieldClassName="md:col-span-2"
                  description="Recurring habits and one-off requests are both welcome."
                />

                <div className="flex flex-wrap items-center gap-3 md:col-span-2">
                  <Button type="submit" disabled={pending}>
                    <SparklesIcon />
                    {pending ? "Building plan…" : "Generate plan"}
                  </Button>
                  {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                </div>
              </form>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
