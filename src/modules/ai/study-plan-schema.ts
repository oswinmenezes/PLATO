import { z } from "zod";

/**
 * Contracts for LLM-built study plans. This file is pure: it validates and
 * formats whatever the model returns, but never decides what to schedule.
 */

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDay(value: string): boolean {
  if (!DAY_RE.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

export const savedPlanRequestSchema = z
  .object({
    roadmapSlug: z.string().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).nullable(),
    dailyMinutes: z.number().int().min(10).max(480),
    startDate: z.string(),
    finishBy: z.string(),
    unavailableDates: z.array(z.string()),
    suggestions: z.string().max(1000),
  })
  .superRefine((value, ctx) => {
    if (!isValidDay(value.startDate)) {
      ctx.addIssue({ code: "custom", path: ["startDate"], message: "Enter a valid start date." });
    }
    if (!isValidDay(value.finishBy)) {
      ctx.addIssue({ code: "custom", path: ["finishBy"], message: "Enter a valid finish date." });
    }
    if (isValidDay(value.startDate) && isValidDay(value.finishBy)) {
      const days =
        (Date.parse(`${value.finishBy}T00:00:00Z`) - Date.parse(`${value.startDate}T00:00:00Z`)) / 86_400_000;
      if (days < 1) {
        ctx.addIssue({
          code: "custom",
          path: ["finishBy"],
          message: "Choose a finish date after the start date.",
        });
      }
    }
    value.unavailableDates.forEach((day, index) => {
      if (!isValidDay(day)) {
        ctx.addIssue({ code: "custom", path: ["unavailableDates", index], message: "Invalid day off." });
      }
    });
  });

// Rollover can extend an existing plan beyond the generation limit.
export const planRequestSchema = savedPlanRequestSchema.refine(
  ({ startDate, finishBy }) => Date.parse(finishBy) - Date.parse(startDate) <= 90 * 86_400_000,
  { path: ["finishBy"], message: "Finish within three months of the start date." },
);

export type PlanRequest = z.output<typeof planRequestSchema>;

export const PLAN_SOURCES = ["roadmap", "habit", "suggestion", "deadline"] as const;
export type PlanSource = (typeof PLAN_SOURCES)[number];

export type PlanTask = {
  id: string;
  day: string;
  title: string;
  minutes: number;
  reason: string;
  source: PlanSource;
  lessonId: string | null;
};

export type PlanDay = {
  day: string;
  tasks: PlanTask[];
  minutes: number;
  /** The model exceeded the daily budget; surfaced instead of silently dropped. */
  overBudget: boolean;
};

export type StudyPlan = {
  title: string;
  summary: string;
  notes: string[];
  startDate: string;
  finishBy: string;
  dailyMinutes: number;
  days: PlanDay[];
  totalMinutes: number;
  taskCount: number;
  unavailableDates: string[];
};

export type PlanContext = {
  timezone: string;
  roadmap: {
    slug: string;
    title: string;
    milestones: {
      title: string;
      lessons: {
        id: string;
        title: string;
        minutes: number;
        status: string;
        weak: boolean;
        optional: boolean;
      }[];
    }[];
    weakTopics: string[];
  };
  deadlines: { day: string; title: string; detail: string; kind: string }[];
  /** Supplied when readjusting a saved plan, e.g. after clearing a day. */
  previousPlan?: StudyPlan | null;
};

export type NormalizeResult =
  | { ok: true; plan: StudyPlan }
  | { ok: false; message: string };

// The model is untrusted: every field is optional and normalized below.
const llmTaskSchema = z
  .object({
    title: z.unknown().optional(),
    minutes: z.unknown().optional(),
    reason: z.unknown().optional(),
    source: z.unknown().optional(),
    lessonId: z.unknown().optional(),
  })
  .passthrough();
const llmFlatTaskSchema = llmTaskSchema.extend({ date: z.unknown().optional(), day: z.unknown().optional() });
const llmDaySchema = z
  .object({ date: z.unknown().optional(), tasks: z.array(llmTaskSchema).optional().default([]) })
  .passthrough();
const llmPlanSchema = z
  .object({
    title: z.unknown().optional(),
    summary: z.unknown().optional(),
    notes: z.array(z.unknown()).optional().default([]),
    days: z.array(llmDaySchema).optional().default([]),
    tasks: z.array(llmFlatTaskSchema).optional().default([]),
  })
  .passthrough();

const MAX_DAYS = 92;
const MAX_TASKS_PER_DAY = 12;
const MAX_MINUTES_PER_TASK = 240;

function clean(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function dayOf(value: unknown): string | null {
  if (typeof value !== "string" || !isValidDay(value)) return null;
  return value;
}

function minutesOf(value: unknown): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return 15;
  return Math.max(5, Math.min(MAX_MINUTES_PER_TASK, Math.round(number)));
}

/** Turns a model response into a renderable plan, dropping anything unsafe. */
export function normalizePlan(
  raw: unknown,
  request: PlanRequest,
  allowedLessonIds: readonly string[],
): NormalizeResult {
  const parsed = llmPlanSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: "The planner returned an unexpected format. Please try again." };
  }

  const start = Date.parse(`${request.startDate}T00:00:00Z`);
  const end = Date.parse(`${request.finishBy}T00:00:00Z`);
  const unavailable = new Set(request.unavailableDates.filter((day) => day >= request.startDate && day <= request.finishBy));
  const allowed = new Set(allowedLessonIds);
  const collected = new Map<string, unknown[]>();

  const add = (value: unknown, date: unknown) => {
    const day = dayOf(date);
    if (!day) return;
    const time = Date.parse(`${day}T00:00:00Z`);
    if (time < start || time > end || unavailable.has(day)) return;
    collected.set(day, [...(collected.get(day) ?? []), value]);
  };
  for (const entry of parsed.data.days) {
    for (const task of entry.tasks) add(task, entry.date);
  }
  for (const task of parsed.data.tasks) add(task, task.date ?? task.day);

  const days: PlanDay[] = [...collected.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, MAX_DAYS)
    .map(([day, tasks]) => {
      const seen = new Set<string>();
      const rows: PlanTask[] = [];
      for (const value of tasks) {
        if (rows.length >= MAX_TASKS_PER_DAY) break;
        const task = llmTaskSchema.parse(value);
        const lessonId = typeof task.lessonId === "string" && allowed.has(task.lessonId) ? task.lessonId : null;
        const title = clean(task.title, 120);
        if (!title) continue;
        const key = `${title.toLowerCase()}|${lessonId ?? ""}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const source = PLAN_SOURCES.find((s) => s === task.source) ?? "suggestion";
        rows.push({
          id: `${day}-${rows.length + 1}`,
          day,
          title,
          minutes: minutesOf(task.minutes),
          reason: clean(task.reason, 200) || "Chosen by Plato for this plan",
          source,
          lessonId,
        });
      }
      const minutes = rows.reduce((sum, task) => sum + task.minutes, 0);
      return { day, tasks: rows, minutes, overBudget: minutes > request.dailyMinutes };
    })
    .filter((day) => day.tasks.length > 0);

  const taskCount = days.reduce((sum, day) => sum + day.tasks.length, 0);
  if (taskCount === 0) {
    return {
      ok: false,
      message: "Plato could not fit any tasks into those dates. Try more time per day or a longer period.",
    };
  }

  return {
    ok: true,
    plan: {
      title: clean(parsed.data.title, 80) || "Your study plan",
      summary: clean(parsed.data.summary, 320) || "A day-by-day plan built from your roadmap and constraints.",
      notes: parsed.data.notes.map((note) => clean(note, 240)).filter(Boolean).slice(0, 6),
      startDate: request.startDate,
      finishBy: request.finishBy,
      dailyMinutes: request.dailyMinutes,
      days,
      totalMinutes: days.reduce((sum, day) => sum + day.minutes, 0),
      taskCount,
      unavailableDates: [...unavailable].sort(),
    },
  };
}
