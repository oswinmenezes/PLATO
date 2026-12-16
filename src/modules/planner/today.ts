import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getTodaysSuggestions } from "@/modules/interviews";
import {
  buildTodaysChecklist,
  selectPlanTasksForDay,
  type ChecklistItem,
  type ChecklistPace,
  type ChecklistRoadmapView,
} from "./checklist-plan";
import { getChecklistState } from "./checklist";
import { listStudyPlans } from "./plans";
import { planCoversDay } from "./plan-timeline";

type Client = SupabaseClient<any>;

export type StudentChecklist = {
  items: ChecklistItem[];
  pace: ChecklistPace;
  planTitle?: string;
  planDay?: string;
};

/**
 * The shared Today's work feed. Saved study plans are the primary source;
 * roadmap lessons and accepted interview suggestions fill the gaps.
 */
export async function buildStudentChecklist(
  supabase: Client,
  userId: string,
  today: string,
  view: ChecklistRoadmapView,
): Promise<StudentChecklist> {
  const [state, plans, suggestions] = await Promise.all([
    getChecklistState(supabase, userId, today),
    listStudyPlans(supabase, userId),
    getTodaysSuggestions(supabase, userId, today),
  ]);

  const todayPlan = plans.find((plan) => planCoversDay(plan.request, today)) ?? null;
  const selection = selectPlanTasksForDay(
    todayPlan,
    today,
    state.doneIds,
    state.planDoneIds,
  );
  const lessonIds = new Set(view?.milestones.flatMap((m) => m.lessons.map((l) => l.id)) ?? []);
  const items = buildTodaysChecklist(
    view,
    state.pace,
    state.doneIds,
    selection.tasks.map((task) => ({
      ...task,
      // A plan built without this roadmap may still carry stale lesson ids.
      lessonId: task.lessonId && lessonIds.has(task.lessonId) ? task.lessonId : null,
    })),
    state.planDoneIds,
    suggestions,
  );

  return {
    items,
    pace: state.pace,
    planTitle: selection.tasks.length > 0 ? todayPlan?.plan.title : undefined,
    planDay:
      selection.tasks.length > 0 && selection.day && selection.day !== today
        ? selection.day
        : undefined,
  };
}
