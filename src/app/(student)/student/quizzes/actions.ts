"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  completeQuizRun,
  getQuizRun,
  listQuizTopics,
  QUIZ_DIFFICULTIES,
  startQuizRun,
  type QuizCompletion,
} from "@/modules/quizzes";

const asStudent = () => assertAccess({ accountTypes: ["student"] });

const refreshQuizPages = (runId?: string) => {
  revalidatePath("/student/quizzes");
  if (runId) revalidatePath(`/student/quizzes/${runId}`);
  revalidatePath("/student/my-learning");
  revalidatePath("/student");
};

const quizRequestSchema = z.object({
  topicId: z.string().min(1),
  difficulty: z.enum(QUIZ_DIFFICULTIES),
});

/** Opens an always-available practice run with server-chosen questions. */
export async function startQuizAction(
  input: unknown,
): Promise<{ ok: true; runId: string } | { ok: false; message: string }> {
  const viewer = await asStudent();
  const parsed = quizRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Choose a topic and difficulty to practise." };

  const supabase = await createClient();
  const topics = await listQuizTopics(supabase);
  if (!topics.some((topic) => topic.id === parsed.data.topicId)) {
    return { ok: false, message: "That topic has no approved practice questions." };
  }

  const runId = await startQuizRun(supabase, viewer.userId, parsed.data);
  if (!runId) return { ok: false, message: "Could not start the quiz. Please try again." };

  refreshQuizPages(runId);
  return { ok: true, runId };
}

/** Submits a whole run; marks and XP are decided only by the server RPC. */
export async function submitQuizAnswersAction(input: {
  runId: string;
  answers: { questionId: string; selectedIndex: number }[];
}): Promise<{ ok: true; result: QuizCompletion } | { ok: false; message: string }> {
  const viewer = await asStudent();
  const parsed = z
    .object({
      runId: z.guid(),
      answers: z
        .array(
          z.object({
            questionId: z.guid(),
            selectedIndex: z.number().int().min(0).max(3),
          }),
        )
        .min(1)
        .max(10),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, message: "Answer every question before submitting." };

  const supabase = await createClient();
  const run = await getQuizRun(supabase, viewer.userId, parsed.data.runId);
  if (!run || run.status !== "in_progress") {
    return { ok: false, message: "That quiz is not open for answers." };
  }

  const allowed = new Set(run.questions.map((question) => question.id));
  const chosen = new Set<string>();
  for (const answer of parsed.data.answers) {
    if (!allowed.has(answer.questionId) || chosen.has(answer.questionId)) {
      return { ok: false, message: "Answer each question exactly once." };
    }
    chosen.add(answer.questionId);
  }
  if (chosen.size !== run.questions.length) {
    return { ok: false, message: "Answer every question before submitting." };
  }

  const completed = await completeQuizRun(supabase, parsed.data.runId, parsed.data.answers);
  if (!completed.ok) return completed;

  refreshQuizPages(parsed.data.runId);
  return completed;
}
