import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import type { QuizRunDetail } from "@/modules/quizzes";
import type { GeneratedPracticeQuestion } from "@/modules/ai/smart-practice-schema";
import { gradeAcademic, type AcademicQuestion } from "./academic-schema";

type Answers = { questionId: string; selectedIndex: number }[];

// The answer key is only readable on the server. Every access is scoped to the authenticated student.
async function load(userId: string, id: string) {
  const { data } = await createAdminClient().from("academic_practice_runs")
    .select("*").eq("student_id", userId).eq("id", id).maybeSingle();
  return data && { ...data, questions: data.questions as unknown as AcademicQuestion[] };
}

export async function saveAcademicQuiz(userId: string, subject: string, difficulty: string, questions: GeneratedPracticeQuestion[]) {
  const { data } = await createAdminClient().from("academic_practice_runs").insert({
    student_id: userId, subject, difficulty,
    questions: questions.map((q) => ({ ...q, id: crypto.randomUUID() })) as Json,
  }).select("id").single();
  return data?.id;
}

export async function getAcademicQuiz(userId: string, id: string): Promise<QuizRunDetail | null> {
  const row = await load(userId, id);
  if (!row) return null;
  const grade = row.answers ? gradeAcademic(row.questions, row.answers as Answers) : null;
  return {
    id, topicId: row.subject, difficulty: row.difficulty,
    createdAt: row.created_at, completedAt: row.completed_at, status: grade ? "completed" : "in_progress",
    score: grade?.score ?? null, correctCount: grade?.correctCount ?? null, total: row.questions.length,
    questions: row.questions.map(({ id, prompt, options }) => ({ id, prompt, options, source: "ai_generated" })),
    results: grade?.results ?? [],
  };
}

export async function submitAcademicQuiz(userId: string, id: string, answers: Answers) {
  const row = await load(userId, id);
  if (!row || row.completed_at) return null;
  const grade = gradeAcademic(row.questions, answers);
  if (!grade) return null;
  const { data } = await createAdminClient().from("academic_practice_runs")
    .update({ answers, correct_count: grade.correctCount, completed_at: new Date().toISOString() })
    .eq("id", id).eq("student_id", userId).is("completed_at", null).select("id").maybeSingle();
  return data ? { ...grade, xpAwarded: 0, xpTotal: 0, improved: false } : null;
}

export async function retryAcademicQuiz(userId: string, id: string) {
  const row = await load(userId, id);
  if (!row?.completed_at) return null;
  return saveAcademicQuiz(userId, row.subject, row.difficulty, row.questions);
}
