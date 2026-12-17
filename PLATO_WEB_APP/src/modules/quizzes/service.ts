import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import { pickQuizQuestions } from "./selection";
import type { QuizDifficulty } from "./schema";

type Client = SupabaseClient<any>;

export type QuizSource = "verified" | "ai_generated";
export type QuizTopic = { id: string; name: string; questionCount: number };
export type QuizQuestionView = { id: string; prompt: string; options: string[]; source: QuizSource };
export type QuizResultView = Omit<QuizQuestionView, "id"> & {
  questionId: string;
  answerIndex: number;
  explanation: string;
  selectedIndex: number;
  correct: boolean;
};
export type QuizRunSummary = {
  id: string;
  topicId: string;
  difficulty: string;
  status: string;
  score: number | null;
  correctCount: number | null;
  total: number;
  createdAt: string;
  completedAt: string | null;
};
export type QuizRunDetail = QuizRunSummary & {
  questions: QuizQuestionView[];
  results: QuizResultView[];
};
export type QuizCompletion = {
  score: number;
  correctCount: number;
  total: number;
  xpAwarded: number;
  xpTotal: number;
  improved: boolean;
  results: QuizResultView[];
};

function optionsOf(value: Json): string[] {
  return Array.isArray(value)
    ? value.filter((option): option is string => typeof option === "string")
    : [];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function integer(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}

function sourceOf(value: unknown): QuizSource {
  return value === "ai_generated" ? "ai_generated" : "verified";
}

function resultOf(value: unknown, sourceByQuestion: Map<string, QuizSource>): QuizResultView | null {
  const row = asRecord(value);
  if (!row || typeof row.questionId !== "string" || typeof row.prompt !== "string") return null;
  return {
    questionId: row.questionId,
    prompt: row.prompt,
    source: sourceByQuestion.get(row.questionId) ?? "verified",
    options: Array.isArray(row.options)
      ? row.options.filter((option): option is string => typeof option === "string")
      : [],
    answerIndex: integer(row.answerIndex),
    explanation: typeof row.explanation === "string" ? row.explanation : "",
    selectedIndex: integer(row.selectedIndex),
    correct: row.correct === true,
  };
}

async function topicsWithQuestions(supabase: Client, prefix?: string): Promise<QuizTopic[]> {
  let query = supabase.from("topics").select("id, name").order("name");
  if (prefix) query = query.like("id", `${prefix}.%`);
  const [{ data: topics }, { data: questions }] = await Promise.all([
    query,
    supabase.from("quiz_questions").select("topic_id"),
  ]);
  const counts = new Map<string, number>();
  for (const question of questions ?? []) {
    counts.set(question.topic_id, (counts.get(question.topic_id) ?? 0) + 1);
  }
  return (topics ?? [])
    .filter((topic) => (counts.get(topic.id) ?? 0) > 0)
    .map((topic) => ({ id: topic.id, name: topic.name, questionCount: counts.get(topic.id)! }));
}

/** Aptitude topics that actually have approved practice questions. */
export async function listQuizTopics(supabase: Client): Promise<QuizTopic[]> {
  return topicsWithQuestions(supabase, "apt");
}

/** Every topic with approved questions, used by Smart Practice. */
export async function listPracticeTopics(supabase: Client): Promise<QuizTopic[]> {
  return topicsWithQuestions(supabase);
}

export async function listQuizRuns(supabase: Client, userId: string): Promise<QuizRunSummary[]> {
  const { data } = await supabase
    .from("quiz_runs")
    .select("id, topic_id, difficulty, status, score, correct_count, question_ids, created_at, completed_at")
    .eq("student_id", userId)
    .order("created_at", { ascending: false });
  return (data ?? []).map((row) => ({
    id: row.id,
    topicId: row.topic_id,
    difficulty: row.difficulty,
    status: row.status,
    score: row.score,
    correctCount: row.correct_count,
    total: row.question_ids.length,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  }));
}

/**
 * Starts a server-issued run. The client supplies only topic and difficulty;
 * the question ids and all marks are fixed here and never trusted from the UI.
 */
export async function startQuizRun(
  supabase: Client,
  userId: string,
  input: { topicId: string; difficulty: QuizDifficulty },
): Promise<string | null> {
  const [{ data: candidates }, { data: attempted }] = await Promise.all([
    supabase
      .from("quiz_questions")
      .select("id")
      .eq("topic_id", input.topicId)
      .eq("difficulty", input.difficulty),
    supabase.from("quiz_attempts").select("question_id").eq("student_id", userId),
  ]);
  if (!candidates || candidates.length === 0) return null;

  const questionIds = pickQuizQuestions(
    candidates,
    (attempted ?? []).map((row) => row.question_id),
  );
  if (questionIds.length === 0) return null;

  const { data: run, error } = await supabase
    .from("quiz_runs")
    .insert({
      student_id: userId,
      topic_id: input.topicId,
      difficulty: input.difficulty,
      question_ids: questionIds,
    })
    .select("id")
    .single();
  return error || !run ? null : run.id;
}

export async function getQuizRun(
  supabase: Client,
  userId: string,
  runId: string,
): Promise<QuizRunDetail | null> {
  const { data: run } = await supabase
    .from("quiz_runs")
    .select("id, topic_id, difficulty, status, score, correct_count, question_ids, created_at, completed_at")
    .eq("id", runId)
    .eq("student_id", userId)
    .maybeSingle();
  if (!run) return null;

  const [{ data: questions }, { data: attempts }] = await Promise.all([
    supabase
      .from("quiz_questions")
      .select("id, prompt, options, answer_index, explanation, source")
      .in("id", run.question_ids),
    supabase.from("quiz_attempts").select("question_id, selected_index, correct").eq("run_id", run.id),
  ]);
  const byId = new Map(
    (questions ?? []).map((question) => [
      question.id,
      {
        view: {
          id: question.id,
          prompt: question.prompt,
          options: optionsOf(question.options),
          source: sourceOf(question.source),
        },
        answerIndex: question.answer_index,
        explanation: question.explanation,
      },
    ]),
  );
  const attemptByQuestion = new Map(
    (attempts ?? []).map((attempt) => [attempt.question_id, attempt]),
  );

  const questionViews: QuizQuestionView[] = [];
  const results: QuizResultView[] = [];
  for (const questionId of run.question_ids) {
    const question = byId.get(questionId);
    if (!question) continue;
    questionViews.push(question.view);
    const attempt = attemptByQuestion.get(questionId);
    if (!attempt) continue;
    results.push({
      prompt: question.view.prompt,
      options: question.view.options,
      questionId,
      answerIndex: question.answerIndex,
      explanation: question.explanation,
      source: question.view.source,
      selectedIndex: attempt.selected_index,
      correct: attempt.correct,
    });
  }

  return {
    id: run.id,
    topicId: run.topic_id,
    difficulty: run.difficulty,
    status: run.status,
    score: run.score,
    correctCount: run.correct_count,
    total: run.question_ids.length,
    createdAt: run.created_at,
    completedAt: run.completed_at,
    questions: questionViews,
    results,
  };
}

/** Completes the run atomically through the server-side RPC. */
export async function completeQuizRun(
  supabase: Client,
  runId: string,
  answers: { questionId: string; selectedIndex: number }[],
): Promise<{ ok: true; result: QuizCompletion } | { ok: false; message: string }> {
  const { data, error } = await supabase.rpc("complete_quiz_run", {
    p_run_id: runId,
    p_answers: answers as Json,
  });
  if (error || !data) {
    return { ok: false, message: "Could not submit the quiz. Check every answer and try again." };
  }

  const row = asRecord(data);
  if (!row) return { ok: false, message: "The quiz result was unavailable. Please try again." };
  const questionIds = Array.isArray(row.results)
    ? row.results
        .map((value) => asRecord(value)?.questionId)
        .filter((id): id is string => typeof id === "string")
    : [];
  const { data: sourceRows } = questionIds.length
    ? await supabase.from("quiz_questions").select("id, source").in("id", questionIds)
    : { data: [] };
  const sourceByQuestion = new Map(
    (sourceRows ?? []).map((question) => [question.id, sourceOf(question.source)]),
  );
  const results = Array.isArray(row.results)
    ? row.results
        .map((value) => resultOf(value, sourceByQuestion))
        .filter((result): result is QuizResultView => result !== null)
    : [];

  return {
    ok: true,
    result: {
      score: integer(row.score),
      correctCount: integer(row.correctCount),
      total: integer(row.total, results.length),
      xpAwarded: integer(row.xpAwarded),
      xpTotal: integer(row.xpTotal),
      improved: row.improved === true,
      results,
    },
  };
}
