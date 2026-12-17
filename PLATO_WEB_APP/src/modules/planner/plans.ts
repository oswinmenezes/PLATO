import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Json } from "@/lib/supabase/database.types";
import { savedPlanRequestSchema, type PlanRequest, type StudyPlan } from "@/modules/ai/study-plan-schema";
import type { PlanRange } from "./plan-timeline";

type Client = SupabaseClient;
type Row = { id: string; request: unknown; plan: unknown; created_at: string; updated_at: string };

export type SavedPlan = {
  id: string;
  request: PlanRequest;
  plan: StudyPlan;
  createdAt: string;
  updatedAt: string;
};

export type SavePlanResult =
  | { ok: true; saved: SavedPlan }
  | { ok: false; code: "overlap" | "save"; message: string };

function toSaved(row: Row): SavedPlan | null {
  const request = savedPlanRequestSchema.safeParse(row.request);
  const plan = row.plan as unknown as StudyPlan | null;
  if (!request.success || !plan || !Array.isArray(plan.days) || typeof plan.title !== "string") {
    return null;
  }
  return {
    id: row.id,
    request: request.data,
    plan,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function payload(userId: string, request: PlanRequest, plan: StudyPlan) {
  return {
    user_id: userId,
    title: plan.title,
    summary: plan.summary,
    notes: plan.notes as Json,
    start_date: request.startDate,
    finish_by: request.finishBy,
    daily_minutes: request.dailyMinutes,
    request: request as unknown as Json,
    plan: plan as unknown as Json,
  };
}

function saveError(error: { message?: string }): SavePlanResult {
  const message = error.message ?? "";
  if (message.includes("already covers")) {
    return { ok: false, code: "overlap", message: "Another plan already covers part of this timeline." };
  }
  return { ok: false, code: "save", message: "Could not save the plan. Please try again." };
}

export async function listStudyPlans(supabase: Client, userId: string, day?: string): Promise<SavedPlan[]> {
  // Catch the interval between local midnight and the scheduled database job.
  const { error: rolloverError } = await supabase.rpc("refresh_study_plans");
  if (rolloverError) console.error("Study plan rollover failed", rolloverError.message);
  let query = supabase
    .from("study_plans")
    .select("id, request, plan, created_at, updated_at")
    .eq("user_id", userId)
    .order("start_date", { ascending: true });
  if (day) query = query.lte("start_date", day).gte("finish_by", day);
  const { data, error } = await query;
  if (error) return [];
  return (data ?? []).map(toSaved).filter((plan): plan is SavedPlan => plan !== null);
}

export async function getStudyPlan(
  supabase: Client,
  userId: string,
  id: string,
): Promise<SavedPlan | null> {
  const { data, error } = await supabase
    .from("study_plans")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  return error || !data ? null : toSaved(data);
}

/** Checks the range against every other plan of this student. */
export async function hasOverlappingPlan(
  supabase: Client,
  userId: string,
  range: PlanRange,
  excludeId?: string,
): Promise<boolean> {
  let query = supabase
    .from("study_plans")
    .select("id")
    .eq("user_id", userId)
    .lte("start_date", range.finishBy)
    .gte("finish_by", range.startDate);
  if (excludeId) query = query.neq("id", excludeId);
  const { data, error } = await query.limit(1);
  return !error && (data?.length ?? 0) > 0;
}

export async function createStudyPlan(
  supabase: Client,
  userId: string,
  request: PlanRequest,
  plan: StudyPlan,
): Promise<SavePlanResult> {
  if (await hasOverlappingPlan(supabase, userId, request)) {
    return { ok: false, code: "overlap", message: "Another plan already covers part of this timeline." };
  }
  const { data, error } = await supabase
    .from("study_plans")
    .insert(payload(userId, request, plan))
    .select("*")
    .single();
  if (error || !data) return saveError(error ?? { message: "No row returned" });
  const saved = toSaved(data);
  return saved ? { ok: true, saved } : { ok: false, code: "save", message: "Could not read the saved plan." };
}

export async function updateStudyPlan(
  supabase: Client,
  userId: string,
  id: string,
  request: PlanRequest,
  plan: StudyPlan,
): Promise<SavePlanResult> {
  if (await hasOverlappingPlan(supabase, userId, request, id)) {
    return { ok: false, code: "overlap", message: "Another plan already covers part of this timeline." };
  }
  const { data, error } = await supabase
    .from("study_plans")
    .update({ ...payload(userId, request, plan), rolled_through: null })
    .eq("id", id)
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error || !data) return saveError(error ?? { message: "No row returned" });
  const saved = toSaved(data);
  return saved ? { ok: true, saved } : { ok: false, code: "save", message: "Could not read the updated plan." };
}

export async function clearStudyPlanDay(
  supabase: Client,
  planId: string,
  day: string,
): Promise<SavePlanResult> {
  const { data, error } = await supabase.rpc("clear_study_plan_day", { p_plan_id: planId, p_day: day });
  if (error?.message.includes("no later study day")) {
    return { ok: false, code: "overlap", message: "There’s no available day before your next plan starts." };
  }
  if (error?.message.includes("no pending tasks")) {
    return { ok: false, code: "save", message: "There are no unfinished tasks to move on this day." };
  }
  const saved = data && toSaved(data);
  if (error || !saved) return saveError(error ?? {});
  return { ok: true, saved };
}
