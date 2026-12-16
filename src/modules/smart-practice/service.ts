import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { GeneratedPracticeQuestion, PracticeAssessment } from "@/modules/ai/smart-practice-schema";
import {
  getQuizRun,
  listPracticeTopics,
  pickQuizQuestions,
  QUIZ_SIZE,
  type QuizRunDetail,
} from "@/modules/quizzes";
import { WEAK_BELOW } from "@/modules/roadmap/mastery";
import { SMART_PRACTICE_SIZE, type PracticeTarget, type SmartPracticeRequest, type WeakTopic } from "./schema";

type Client = SupabaseClient<any>;

export type SmartPracticeSession = {
  id: string;
  runId: string;
  companyId: string | null;
  companyName: string;
  role: string;
  assessment: string;
  difficulty: string;
  topicId: string;
  weakTopicIds: string[];
  createdAt: string;
  status: string;
  score: number | null;
  correctCount: number | null;
  total: number;
};

export type SmartPracticeDetail = Omit<
  SmartPracticeSession,
  "status" | "score" | "correctCount" | "total" | "difficulty"
> & {
  run: QuizRunDetail;
  weakTopics: { id: string; name: string }[];
};

export type PracticeSetPlan = {
  verifiedIds: string[];
  verifiedPrompts: string[];
  generatedCount: number;
  weakTopicIds: string[];
  allowedTopics: { id: string; name: string }[];
};

function topicIdOf(value: unknown): string | null {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row !== "object") return null;
  const topicId = (row as { topic_id?: unknown }).topic_id;
  return typeof topicId === "string" ? topicId : null;
}

/** Job assessment labels map to the five Smart Practice assessment types. */
function practiceAssessmentOf(value: string | null): PracticeAssessment | null {
  switch (value) {
    case "online_test":
      return "aptitude";
    case "coding_round":
      return "coding";
    case "technical_interview":
      return "technical";
    case "hr_interview":
      return "hr";
    case "case_interview":
    case "group_discussion":
      return "domain";
    default:
      return null;
  }
}

/** Saved targets plus weak topics feed the setup screen. */
export async function listPracticeTargets(supabase: Client, userId: string): Promise<PracticeTarget[]> {
  const { data } = await supabase
    .from("student_target_companies")
    .select("id, company_name, company_id, role, assessment_type, target_date")
    .eq("student_id", userId)
    .order("created_at");
  return (data ?? []).map((row) => ({
    id: row.id,
    companyName: row.company_name,
    companyId: row.company_id,
    role: row.role,
    assessment: practiceAssessmentOf(row.assessment_type),
    targetDate: row.target_date,
  }));
}

/** Weak means a roadmap check below 60% or a question missed in recent practice. */
export async function getWeakTopics(supabase: Client, userId: string): Promise<WeakTopic[]> {
  const [{ data: mastery }, { data: missed }, { data: topics }] = await Promise.all([
    supabase
      .from("topic_mastery")
      .select("topic_id, score")
      .eq("student_id", userId)
      .lt("score", WEAK_BELOW),
    supabase
      .from("quiz_attempts")
      .select("quiz_questions(topic_id)")
      .eq("student_id", userId)
      .eq("correct", false)
      .order("created_at", { ascending: false })
      .limit(60),
    supabase.from("topics").select("id, name"),
  ]);

  const scores = new Map((mastery ?? []).map((row) => [row.topic_id, Number(row.score)]));
  const misses = new Map<string, number>();
  for (const attempt of missed ?? []) {
    const topicId = topicIdOf(attempt.quiz_questions);
    if (topicId) misses.set(topicId, (misses.get(topicId) ?? 0) + 1);
  }
  const names = new Map((topics ?? []).map((topic) => [topic.id, topic.name]));
  const ids = new Set([...scores.keys(), ...misses.keys()]);

  return [...ids]
    .map((id) => ({
      id,
      name: names.get(id) ?? id,
      reason: scores.has(id) ? "Roadmap check below 60%" : "Missed in recent practice",
    }))
    .sort((a, b) => {
      const aScore = scores.get(a.id) ?? 1;
      const bScore = scores.get(b.id) ?? 1;
      return aScore - bScore || (misses.get(b.id) ?? 0) - (misses.get(a.id) ?? 0);
    })
    .slice(0, 6);
}

/** Topic IDs missed in one run, used to adapt the immediately following set. */
export async function weakTopicIdsForRun(supabase: Client, userId: string, runId: string): Promise<string[]> {
  const { data } = await supabase
    .from("quiz_attempts")
    .select("quiz_questions(topic_id)")
    .eq("run_id", runId)
    .eq("student_id", userId)
    .eq("correct", false);
  const ids = new Set<string>();
  for (const attempt of data ?? []) {
    const topicId = topicIdOf(attempt.quiz_questions);
    if (topicId) ids.add(topicId);
  }
  return [...ids].slice(0, 6);
}

/**
 * Approved, verified questions are chosen first (main topic, then weak topics,
 * unseen before seen). Only the missing places are offered to the AI module.
 */
export async function prepareSmartPractice(
  supabase: Client,
  userId: string,
  input: SmartPracticeRequest,
): Promise<PracticeSetPlan | null> {
  const [practiceTopics, allTopics, attempted] = await Promise.all([
    listPracticeTopics(supabase),
    supabase.from("topics").select("id, name").then(({ data }) => data ?? []),
    supabase.from("quiz_attempts").select("question_id").eq("student_id", userId).then(({ data }) => data ?? []),
  ]);
  if (!practiceTopics.some((topic) => topic.id === input.topicId)) return null;

  const knownIds = new Set(allTopics.map((topic) => topic.id));
  const weakTopicIds = [...new Set(input.weakTopicIds)]
    .filter((id) => id !== input.topicId && knownIds.has(id))
    .slice(0, 6);
  const allowedIds = [input.topicId, ...weakTopicIds];

  const { data: candidates } = await supabase
    .from("quiz_questions")
    .select("id, topic_id, prompt")
    .eq("difficulty", input.difficulty)
    .eq("source", "verified")
    .in("topic_id", allowedIds);

  const seen = attempted.map((row) => row.question_id);
  const chosen: { id: string; prompt: string }[] = [];
  const used = new Set<string>();
  for (const topicId of allowedIds) {
    if (chosen.length >= QUIZ_SIZE) break;
    const pool = (candidates ?? []).filter((question) => question.topic_id === topicId && !used.has(question.id));
    for (const id of pickQuizQuestions(pool, seen, QUIZ_SIZE - chosen.length)) {
      const question = pool.find((candidate) => candidate.id === id);
      if (!question) continue;
      chosen.push({ id: question.id, prompt: question.prompt });
      used.add(question.id);
    }
  }

  const names = new Map(allTopics.map((topic) => [topic.id, topic.name]));
  return {
    verifiedIds: chosen.map((question) => question.id),
    verifiedPrompts: chosen.map((question) => question.prompt),
    generatedCount: SMART_PRACTICE_SIZE - chosen.length,
    weakTopicIds,
    allowedTopics: allowedIds.flatMap((id) => (names.has(id) ? [{ id, name: names.get(id)! }] : [])),
  };
}

/** The database validates every generated question again before it stores one. */
export async function createSmartPracticeRun(
  supabase: Client,
  userId: string,
  input: SmartPracticeRequest,
  plan: PracticeSetPlan,
  generated: GeneratedPracticeQuestion[],
): Promise<string | null> {
  const { data, error } = await supabase.rpc("create_smart_practice_run", {
    p_topic_id: input.topicId,
    p_difficulty: input.difficulty,
    p_company_name: input.companyName,
    // Generated types mark UUID args non-null; the RPC intentionally accepts null.
    p_company_id: (input.companyId ?? null) as string,
    p_role: input.role,
    p_assessment: input.assessment,
    p_weak_topic_ids: plan.weakTopicIds,
    p_verified_ids: plan.verifiedIds,
    p_generated: generated as unknown as Json,
  });
  if (error || !data) return null;
  return data;
}

export async function listSmartPracticeSessions(supabase: Client, userId: string): Promise<SmartPracticeSession[]> {
  const { data: sessions } = await supabase
    .from("smart_practice_sessions")
    .select("id, run_id, company_id, company_name, role, assessment, topic_id, weak_topic_ids, created_at")
    .eq("student_id", userId)
    .order("created_at", { ascending: false });
  if (!sessions?.length) return [];

  const { data: runs } = await supabase
    .from("quiz_runs")
    .select("id, status, score, correct_count, difficulty, question_ids")
    .in("id", sessions.map((session) => session.run_id));
  const runById = new Map((runs ?? []).map((run) => [run.id, run]));

  return sessions.flatMap((session) => {
    const run = runById.get(session.run_id);
    if (!run) return [];
    return [{
      id: session.id,
      runId: session.run_id,
      companyId: session.company_id,
      companyName: session.company_name,
      role: session.role,
      assessment: session.assessment,
      difficulty: run.difficulty,
      topicId: session.topic_id,
      weakTopicIds: session.weak_topic_ids,
      createdAt: session.created_at,
      status: run.status,
      score: run.score,
      correctCount: run.correct_count,
      total: run.question_ids.length,
    }];
  });
}

export async function getSmartPracticeRun(
  supabase: Client,
  userId: string,
  runId: string,
): Promise<SmartPracticeDetail | null> {
  const { data: session } = await supabase
    .from("smart_practice_sessions")
    .select("id, run_id, company_id, company_name, role, assessment, topic_id, weak_topic_ids, created_at")
    .eq("run_id", runId)
    .eq("student_id", userId)
    .maybeSingle();
  if (!session) return null;

  const [run, topics] = await Promise.all([
    getQuizRun(supabase, userId, runId),
    supabase
      .from("topics")
      .select("id, name")
      .in("id", [session.topic_id, ...session.weak_topic_ids])
      .then(({ data }) => data ?? []),
  ]);
  if (!run) return null;

  return {
    id: session.id,
    runId: session.run_id,
    companyId: session.company_id,
    companyName: session.company_name,
    role: session.role,
    assessment: session.assessment,
    topicId: session.topic_id,
    weakTopicIds: session.weak_topic_ids,
    createdAt: session.created_at,
    run,
    weakTopics: topics.map((topic) => ({ id: topic.id, name: topic.name })),
  };
}
