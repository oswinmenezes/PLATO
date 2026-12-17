"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { generateStudyPlan, planRequestSchema } from "@/modules/ai";
import type { PlanContext, PlanRequest, StudyPlan } from "@/modules/ai/study-plan-schema";
import { listCalendarEvents } from "@/modules/events/service";
import {
  clearStudyPlanDay,
  getStudyPlan,
  hasOverlappingPlan,
  createStudyPlan,
  updateStudyPlan,
  type SavedPlan,
} from "@/modules/planner/plans";
import { getStudentSchedule } from "@/modules/recruitment/student-schedule";
import { getRoadmapOverview } from "@/modules/roadmap/service";
import { buildCalendarItems } from "./items";

export type PlanActionResult =
  | { ok: true; saved: SavedPlan }
  | {
      ok: false;
      code: "invalid_plan" | "not_configured" | "provider_error" | "overlap" | "save" | "not_found";
      message: string;
    };

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const clearDaySchema = z.object({ planId: z.guid(), day: z.string().regex(DAY_RE) });
const replanSchema = z.object({
  planId: z.guid(),
  title: z.string().trim().min(1).max(120),
  changes: z.string().trim().max(1000),
  request: planRequestSchema,
});

type Viewer = { userId: string; timezone: string };

/** Gathers roadmap/deadline context. All schedule decisions stay in the ai module. */
async function buildPlanContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  viewer: Viewer,
  request: PlanRequest,
  previousPlan: StudyPlan | null,
): Promise<PlanContext> {
  const [roadmap, events, { jobs, applications }] = await Promise.all([
    request.roadmapSlug
      ? getRoadmapOverview(supabase, viewer.userId, request.roadmapSlug)
      : Promise.resolve(null),
    listCalendarEvents(supabase, viewer.userId),
    getStudentSchedule(supabase, viewer.userId),
  ]);
  const view = roadmap?.view ?? null;
  if (request.roadmapSlug && (!view || view.slug !== request.roadmapSlug)) {
    throw new Error("Choose an available roadmap first.");
  }

  const calendar = buildCalendarItems(
    {
      events,
      jobs,
      applications,
    },
    viewer.timezone,
  );

  return {
    timezone: viewer.timezone,
    roadmap: view
      ? {
          slug: view.slug,
          title: view.title,
          milestones: view.milestones.map((m) => ({
            title: m.title,
            lessons: m.lessons.map((l) => ({
              id: l.id,
              title: l.title,
              minutes: l.estMinutes,
              status: l.progress ?? "new",
              weak: l.mastery === "weak",
              optional: l.optional,
            })),
          })),
          weakTopics: view.weak.map((w) => w.name),
        }
      : { slug: "", title: "No roadmap", milestones: [], weakTopics: [] },
    deadlines: calendar
      .filter((i) => i.kind !== "open_event" && i.day >= request.startDate && i.day <= request.finishBy)
      .slice(0, 20)
      .map((i) => ({ day: i.day, title: i.title, detail: i.detail, kind: i.kind })),
    previousPlan,
  };
}

/** Fresh task keys stop yesterday's checklist ticks carrying over to a new schedule. */
function rekeyPlanTasks(plan: StudyPlan): StudyPlan {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
  const days = plan.days.map((day) => ({
    ...day,
    tasks: day.tasks.map((task, index) => ({
      ...task,
      id: `${task.day}-${index + 1}-${suffix}`,
    })),
  }));
  return { ...plan, days };
}

/** Plan changes also show up in Today's checklist and on the dashboard. */
function revalidatePlanPaths() {
  revalidatePath("/student/planner");
  revalidatePath("/student/my-learning");
  revalidatePath("/student");
}

/** One plan per timeline; new plans must not overlap a saved one. */
export async function generatePlanAction(input: PlanRequest): Promise<PlanActionResult> {
  const viewer = await assertAccess({ accountTypes: ["student"] });
  const parsed = planRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "invalid_plan", message: "Check your dates and daily minutes, then try again." };
  }
  const request = parsed.data;
  const supabase = await createClient();
  if (await hasOverlappingPlan(supabase, viewer.userId, request)) {
    return { ok: false, code: "overlap", message: "Another plan already covers part of this timeline." };
  }

  let context: PlanContext;
  try {
    context = await buildPlanContext(supabase, viewer, request, null);
  } catch (error) {
    return { ok: false, code: "invalid_plan", message: (error as Error).message };
  }
  const result = await generateStudyPlan(request, context);
  if (!result.ok) return { ok: false, code: result.code, message: result.message };

  const saved = await createStudyPlan(supabase, viewer.userId, request, result.plan);
  if (saved.ok) revalidatePlanPaths();
  return saved;
}

/** Move unfinished tasks without regenerating or rekeying the plan. */
export async function clearPlanDayAction(input: {
  planId: string;
  day: string;
}): Promise<PlanActionResult> {
  await assertAccess({ accountTypes: ["student"] });
  const parsed = clearDaySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "invalid_plan", message: "Choose a day in your study plan." };
  }
  const updated = await clearStudyPlanDay(await createClient(), parsed.data.planId, parsed.data.day);
  if (updated.ok) revalidatePlanPaths();
  return updated;
}

/** Rebuilds a saved plan from its edited goals, replacing every day and task. */
export async function replanPlanAction(
  input: z.input<typeof replanSchema>,
): Promise<PlanActionResult> {
  const viewer = await assertAccess({ accountTypes: ["student"] });
  const parsed = replanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "invalid_plan", message: "Check the edited plan and try again." };
  }

  const supabase = await createClient();
  const saved = await getStudyPlan(supabase, viewer.userId, parsed.data.planId);
  if (!saved) return { ok: false, code: "not_found", message: "That plan no longer exists." };

  let context: PlanContext;
  try {
    // No previousPlan: this is a fresh schedule, not a day-by-day adjustment.
    context = await buildPlanContext(supabase, viewer, parsed.data.request, null);
  } catch (error) {
    return { ok: false, code: "invalid_plan", message: (error as Error).message };
  }

  const instructions = [
    `Preferred title: ${parsed.data.title}`,
    `Current goal for context: ${saved.plan.summary}`,
    `Latest change request: ${parsed.data.changes || "Keep the current goal and use the updated settings."}`,
    "Apply the latest changes over any conflicting earlier preferences. Update the summary to match.",
  ].join("\n");
  const result = await generateStudyPlan(parsed.data.request, context, instructions);
  if (!result.ok) return { ok: false, code: result.code, message: result.message };

  const plan = rekeyPlanTasks({
    ...result.plan,
    title: parsed.data.title,
  });
  const updated = await updateStudyPlan(
    supabase,
    viewer.userId,
    saved.id,
    parsed.data.request,
    plan,
  );
  if (updated.ok) revalidatePlanPaths();
  return updated;
}
