/**
 * Builds Today's checklist. A saved study plan takes priority; without one,
 * Plato picks the next roadmap lesson first, then weak topics, then a little
 * more roadmap work, bounded by the time the student said they have today.
 */

import type { PlanDay, PlanSource } from "@/modules/ai/study-plan-schema";
import { planCoversDay, type PlanRange } from "./plan-timeline";

export const CHECKLIST_PACES = [30, 60, 90] as const;
export type ChecklistPace = (typeof CHECKLIST_PACES)[number];
export const DEFAULT_CHECKLIST_PACE: ChecklistPace = 60;

export type ChecklistItem = {
  /** Stable key for React and for today's completion state. */
  key: string;
  /** Roadmap lesson id: completing it through Plato can award capped XP. */
  lessonId: string | null;
  /** Saved-plan task key (`planId:taskId`): completing it awards capped XP. */
  planTaskId: string | null;
  /** Accepted interview suggestion: marking it done never awards XP. */
  suggestionId: string | null;
  title: string;
  reason: string;
  estMinutes: number;
  done: boolean;
  source: PlanSource | "roadmap" | "interview";
};

export type ChecklistSuggestion = {
  id: string;
  title: string;
  reason: string;
  minutes: number;
  done: boolean;
};

export type ChecklistPlanTask = {
  planId: string;
  id: string;
  title: string;
  reason: string;
  minutes: number;
  source: PlanSource;
  lessonId: string | null;
};

export type ChecklistCompletion = { xpAwarded: number; xpTotal: number };

/** The smallest part of a saved plan needed to pick work for a day. */
type SelectablePlan = {
  id: string;
  request: PlanRange & { unavailableDates: string[] };
  plan: { days: PlanDay[] };
};

export type ChecklistPlanSelection = {
  tasks: ChecklistPlanTask[];
  /** The plan day the tasks came from; different from today when work was deferred. */
  day: string | null;
};

/**
 * Picks the saved plan's work for today. If the plan covers today but has no
 * tasks there (or they were all cleared), use its next unfinished day instead
 * of silently dropping the plan from the checklist. Explicit days off stay empty.
 */
export function selectPlanTasksForDay(
  saved: SelectablePlan | null,
  day: string,
  doneIds: string[] = [],
  planDoneIds: string[] = [],
): ChecklistPlanSelection {
  if (!saved || !planCoversDay(saved.request, day) || saved.request.unavailableDates.includes(day)) {
    return { tasks: [], day: null };
  }

  const isDone = (task: PlanDay["tasks"][number]) =>
    planDoneIds.includes(`${saved.id}:${task.id}`) ||
    (task.lessonId !== null && doneIds.includes(task.lessonId));

  const toChecklistTask = (task: PlanDay["tasks"][number]): ChecklistPlanTask => ({
    planId: saved.id,
    id: task.id,
    title: task.title,
    reason: task.reason,
    minutes: task.minutes,
    source: task.source,
    lessonId: task.lessonId,
  });

  const today = saved.plan.days.find((entry) => entry.day === day);
  if (today && today.tasks.length > 0) {
    return { tasks: today.tasks.map(toChecklistTask), day };
  }

  const next = saved.plan.days
    .filter(
      (entry) =>
        entry.day > day &&
        entry.tasks.length > 0 &&
        !saved.request.unavailableDates.includes(entry.day) &&
        entry.tasks.some((task) => !isDone(task)),
    )
    .sort((a, b) => a.day.localeCompare(b.day))[0];
  if (!next) return { tasks: [], day: null };

  return {
    tasks: next.tasks
      .filter((task) => !isDone(task))
      .map((task) => ({
        ...toChecklistTask(task),
        reason: `Planned for ${next.day} · ${task.reason}`,
      })),
    day: next.day,
  };
}

type PlanLesson = {
  id: string;
  title: string;
  estMinutes: number;
  progress: unknown;
};

export type ChecklistRoadmapView = {
  milestones: { lessons: PlanLesson[] }[];
  next: PlanLesson | null;
  weak: { name: string; lessonId: string | null }[];
} | null;

/** Builds today's checklist; items finished today are kept visible at the bottom. */
export function buildTodaysChecklist(
  view: ChecklistRoadmapView,
  pace: ChecklistPace,
  doneIds: string[] = [],
  planTasks: ChecklistPlanTask[] = [],
  planDoneIds: string[] = [],
  suggestions: ChecklistSuggestion[] = [],
): ChecklistItem[] {
  // Suggestions the student accepted after a mock interview are ordinary
  // tasks for today, but they do not pay XP twice for the same interview.
  const suggestionRows: ChecklistItem[] = suggestions.map((suggestion) => ({
    key: `suggestion:${suggestion.id}`,
    lessonId: null,
    planTaskId: null,
    suggestionId: suggestion.id,
    title: suggestion.title,
    reason: suggestion.reason,
    estMinutes: suggestion.minutes,
    done: suggestion.done,
    source: "interview",
  }));
  const byDone = (rows: ChecklistItem[]) => [...rows.filter((row) => !row.done), ...rows.filter((row) => row.done)];

  if (planTasks.length > 0) {
    const doneLessons = new Set(doneIds);
    const doneTasks = new Set(planDoneIds);
    const rows = planTasks.map((task) => {
      const taskKey = `${task.planId}:${task.id}`;
      return {
        key: taskKey,
        lessonId: task.lessonId,
        planTaskId: task.lessonId ? null : taskKey,
        suggestionId: null,
        title: task.title,
        reason: task.reason,
        estMinutes: task.minutes,
        done: doneTasks.has(taskKey) || Boolean(task.lessonId && doneLessons.has(task.lessonId)),
        source: task.source,
      };
    });
    return byDone([...rows, ...suggestionRows]);
  }

  if (!view) return byDone(suggestionRows);

  const lessons = view.milestones.flatMap((m) => m.lessons);
  const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  const used = new Set<string>();

  const finished: ChecklistItem[] = [];
  for (const lessonId of doneIds) {
    const lesson = byId.get(lessonId);
    if (!lesson || used.has(lessonId)) continue;
    used.add(lessonId);
    finished.push({
      key: lessonId,
      lessonId,
      planTaskId: null,
      suggestionId: null,
      title: lesson.title,
      reason: "Finished today",
      estMinutes: lesson.estMinutes,
      done: true,
      source: "roadmap",
    });
  }

  const pending: ChecklistItem[] = [];
  const add = (lesson: PlanLesson | undefined, reason: string) => {
    if (!lesson || used.has(lesson.id) || lesson.progress) return;
    used.add(lesson.id);
    pending.push({
      key: lesson.id,
      lessonId: lesson.id,
      planTaskId: null,
      suggestionId: null,
      title: lesson.title,
      reason,
      estMinutes: lesson.estMinutes,
      done: false,
      source: "roadmap",
    });
  };

  add(view.next ?? undefined, "Up next in your roadmap");
  for (const weak of view.weak) {
    if (!weak.lessonId) continue;
    add(byId.get(weak.lessonId), `Revise ${weak.name} · weak topic`);
  }
  for (const lesson of lessons) {
    add(lesson, "Keep your roadmap moving");
    if (pending.length >= 4) break;
  }

  const planned: ChecklistItem[] = [];
  let minutes = 0;
  for (const item of pending) {
    // Always offer one item, even if it is longer than the chosen budget.
    if (planned.length > 0 && minutes + item.estMinutes > pace) break;
    planned.push(item);
    minutes += item.estMinutes;
  }

  return byDone([...planned, ...finished, ...suggestionRows]);
}
