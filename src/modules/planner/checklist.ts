import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import {
  CHECKLIST_PACES,
  DEFAULT_CHECKLIST_PACE,
  type ChecklistCompletion,
  type ChecklistPace,
} from "./checklist-plan";

type Client = SupabaseClient<any>;
type Prefs = Record<string, Json>;

const PACE_KEY = "checklist_minutes";
const DAY_KEY = "checklist_day";
const DONE_KEY = "checklist_done";
const PLAN_DAY_KEY = "checklist_plan_day";
const PLAN_DONE_KEY = "checklist_plan_done";

export type ChecklistState = { pace: ChecklistPace; doneIds: string[]; planDoneIds: string[] };

async function readPrefs(supabase: Client, userId: string): Promise<Prefs> {
  const { data } = await supabase
    .from("student_profiles")
    .select("career_prefs")
    .eq("user_id", userId)
    .maybeSingle();
  return (data?.career_prefs ?? {}) as Prefs;
}

function parsePace(value: Json | undefined): ChecklistPace {
  const minutes = typeof value === "number" ? value : Number(value);
  return CHECKLIST_PACES.includes(minutes as ChecklistPace)
    ? (minutes as ChecklistPace)
    : DEFAULT_CHECKLIST_PACE;
}

/** Reads the student's time budget and the lessons they finished today. */
export async function getChecklistState(
  supabase: Client,
  userId: string,
  today: string,
): Promise<ChecklistState> {
  const prefs = await readPrefs(supabase, userId);
  const done = prefs[DONE_KEY];
  const doneIds =
    prefs[DAY_KEY] === today && Array.isArray(done)
      ? done.filter((value): value is string => typeof value === "string")
      : [];
  const planDone = prefs[PLAN_DONE_KEY];
  const planDoneIds =
    prefs[PLAN_DAY_KEY] === today && Array.isArray(planDone)
      ? planDone.filter((value): value is string => typeof value === "string")
      : [];
  return { pace: parsePace(prefs[PACE_KEY]), doneIds, planDoneIds };
}

/** Saves the time budget Plato should plan around, preserving other preferences. */
export async function setChecklistPace(
  supabase: Client,
  userId: string,
  minutes: ChecklistPace,
): Promise<boolean> {
  const prefs = await readPrefs(supabase, userId);
  const { error } = await supabase.from("student_profiles").upsert(
    {
      user_id: userId,
      career_prefs: { ...prefs, [PACE_KEY]: minutes } as Json,
    },
    { onConflict: "user_id" },
  );
  return !error;
}

function toCompletion(data: unknown): ChecklistCompletion {
  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  const awarded = Number(row?.xp_awarded ?? 0);
  const total = Number(row?.xp_total ?? 0);
  return {
    xpAwarded: Number.isFinite(awarded) ? awarded : 0,
    xpTotal: Number.isFinite(total) ? total : 0,
  };
}

type CompletionResult =
  | { ok: true; result: ChecklistCompletion }
  | { ok: false; message: string };

/** Completes a roadmap lesson, awards capped XP and records it as done today. */
export async function completeChecklistLesson(
  supabase: Client,
  lessonId: string,
): Promise<CompletionResult> {
  const { data, error } = await supabase.rpc("complete_checklist_lesson", {
    p_lesson_id: lessonId,
  });
  if (error) return { ok: false, message: "Could not save. Please try again." };
  return { ok: true, result: toCompletion(data) };
}

/** Completes a saved-plan task, awards capped XP and records it as done today. */
export async function completeChecklistPlanTask(
  supabase: Client,
  planId: string,
  taskId: string,
): Promise<CompletionResult> {
  const { data, error } = await supabase.rpc("complete_checklist_plan_task", {
    p_plan_id: planId,
    p_task_id: taskId,
  });
  if (error) return { ok: false, message: "Could not save. Please try again." };
  return { ok: true, result: toCompletion(data) };
}
