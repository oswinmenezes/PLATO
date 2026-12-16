"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { utcToZonedLocal } from "@/lib/time";
import {
  completeChecklistLesson,
  completeChecklistPlanTask,
  setChecklistPace,
} from "@/modules/planner/checklist";
import { setSuggestionStatus } from "@/modules/interviews";
import { getStudyPlan } from "@/modules/planner/plans";
import { planCoversDay } from "@/modules/planner/plan-timeline";
import {
  CHECKLIST_PACES,
  type ChecklistCompletion,
  type ChecklistPace,
} from "@/modules/planner/checklist-plan";

const asStudent = () => assertAccess({ accountTypes: ["student"] });

export async function completeChecklistLessonAction(
  lessonId: string,
): Promise<{ ok: true; result: ChecklistCompletion } | { ok: false; message: string }> {
  await asStudent();
  const id = z.guid().safeParse(lessonId);
  if (!id.success) return { ok: false, message: "Unknown task." };

  const result = await completeChecklistLesson(await createClient(), id.data);
  if (result.ok) {
    revalidatePath("/student/my-learning");
    revalidatePath("/student/roadmap", "layout");
    revalidatePath("/student");
  }
  return result;
}

/** Completes today's task from a saved Plato plan and awards capped XP. */
export async function completeChecklistPlanTaskAction(input: {
  planId: string;
  taskId: string;
}): Promise<{ ok: true; result: ChecklistCompletion } | { ok: false; message: string }> {
  const viewer = await asStudent();
  const parsed = z
    .object({ planId: z.guid(), taskId: z.string().min(1).max(80) })
    .safeParse(input);
  if (!parsed.success) return { ok: false, message: "Unknown task." };

  const supabase = await createClient();
  const today = utcToZonedLocal(new Date().toISOString(), viewer.timezone).slice(0, 10);
  const saved = await getStudyPlan(supabase, viewer.userId, parsed.data.planId);
  // The checklist may surface the plan's next unfinished day when today has no
  // tasks, so accept any live task in a plan that covers today.
  const task = saved && planCoversDay(saved.request, today)
    ? saved.plan.days
        .filter((day) => !saved.request.unavailableDates.includes(day.day))
        .flatMap((day) => day.tasks)
        .find((t) => t.id === parsed.data.taskId)
    : null;
  if (!task) return { ok: false, message: "That task is not in your current plan." };

  const result = await completeChecklistPlanTask(
    supabase,
    parsed.data.planId,
    parsed.data.taskId,
  );
  if (result.ok) {
    revalidatePath("/student/my-learning");
    revalidatePath("/student/planner");
    revalidatePath("/student");
  }
  return result;
}

/** A suggestion accepted after a mock interview: finishing it pays no extra XP. */
export async function completeSuggestionAction(
  suggestionId: string,
): Promise<{ ok: true; result: ChecklistCompletion } | { ok: false; message: string }> {
  const viewer = await asStudent();
  const id = z.guid().safeParse(suggestionId);
  if (!id.success) return { ok: false, message: "Unknown suggestion." };

  const supabase = await createClient();
  const today = utcToZonedLocal(new Date().toISOString(), viewer.timezone).slice(0, 10);
  const ok = await setSuggestionStatus(supabase, viewer.userId, id.data, "done", today);
  if (!ok) return { ok: false, message: "Could not mark that task as done. Please try again." };

  revalidatePath("/student/my-learning");
  revalidatePath("/student/interviews", "layout");
  revalidatePath("/student");
  return { ok: true, result: { xpAwarded: 0, xpTotal: 0 } };
}

export async function setChecklistPaceAction(minutes: number): Promise<boolean> {
  const viewer = await asStudent();
  const parsed = z
    .number()
    .int()
    .refine((value) => (CHECKLIST_PACES as readonly number[]).includes(value))
    .safeParse(minutes);
  if (!parsed.success) return false;

  const ok = await setChecklistPace(await createClient(), viewer.userId, parsed.data as ChecklistPace);
  if (ok) {
    revalidatePath("/student/my-learning");
    revalidatePath("/student");
  }
  return ok;
}
