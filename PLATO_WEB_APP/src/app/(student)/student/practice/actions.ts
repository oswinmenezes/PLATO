"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { generateSmartPracticeQuestions, smartPracticeRequestSchema, type GeneratedPracticeQuestion } from "@/modules/ai";
import { completeQuizRun, getQuizRun, type QuizCompletion } from "@/modules/quizzes";
import {
  adaptivePracticeSchema,
  createSmartPracticeRun,
  getSmartPracticeRun,
  prepareSmartPractice,
  weakTopicIdsForRun,
  type SmartPracticeRequest,
} from "@/modules/smart-practice";

const asStudent = () => assertAccess({ accountTypes: ["student"] });

const refreshPracticePages = (runId?: string) => {
  revalidatePath("/student/practice");
  if (runId) revalidatePath(`/student/practice/${runId}`);
  revalidatePath("/student/quizzes");
  revalidatePath("/student/my-learning");
  revalidatePath("/student");
};

type OpenResult = { ok: true; runId: string } | { ok: false; message: string };

async function openPracticeSet(input: unknown): Promise<OpenResult> {
  const viewer = await asStudent();
  const parsed = smartPracticeRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check your practice choices and try again." };

  const supabase: any = await createClient();
  let request: SmartPracticeRequest = parsed.data;
  if (request.companyId) {
    const { data: target } = await supabase
      .from("student_target_companies")
      .select("company_name")
      .eq("id", request.companyId)
      .eq("student_id", viewer.userId)
      .maybeSingle();
    if (!target) return { ok: false, message: "Choose one of your saved target companies." };
    request = { ...request, companyName: target.company_name };
  }

  const plan = await prepareSmartPractice(supabase, viewer.userId, request);
  if (!plan) return { ok: false, message: "That topic has no approved practice questions." };

  let generated: GeneratedPracticeQuestion[] = [];
  if (plan.generatedCount > 0) {
    const response = await generateSmartPracticeQuestions(
      {
        companyName: request.companyName,
        role: request.role,
        assessment: request.assessment,
        difficulty: request.difficulty,
        topicIds: plan.allowedTopics.map((topic) => topic.id),
        weakTopicIds: plan.weakTopicIds,
      },
      plan.allowedTopics,
      plan.generatedCount,
      plan.verifiedPrompts,
    );
    if (!response.ok) return { ok: false, message: response.message };
    generated = response.data;
  }

  const runId = await createSmartPracticeRun(supabase, viewer.userId, request, plan, generated);
  if (!runId) return { ok: false, message: "Could not start the practice set. Please try again." };

  refreshPracticePages(runId);
  return { ok: true, runId };
}

/** Opens a company/role/assessment set: verified questions first, AI fillers last. */
export async function startSmartPracticeAction(input: unknown): Promise<OpenResult> {
  return openPracticeSet(input);
}

/** Reuses the choices from a finished set and targets the topics just missed. */
export async function startAdaptivePracticeAction(input: unknown): Promise<OpenResult> {
  const viewer = await asStudent();
  const parsed = adaptivePracticeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "That practice set could not be found." };

  const supabase = await createClient();
  const previous = await getSmartPracticeRun(supabase, viewer.userId, parsed.data.runId);
  if (!previous || previous.run.status !== "completed") {
    return { ok: false, message: "Finish the current set before starting an adaptive one." };
  }
  const missed = await weakTopicIdsForRun(supabase, viewer.userId, previous.runId);
  const weakTopicIds = missed.length ? missed : previous.weakTopicIds;

  return openPracticeSet({
    companyName: previous.companyName,
    companyId: previous.companyId,
    role: previous.role,
    assessment: previous.assessment,
    difficulty: previous.run.difficulty,
    topicId: previous.topicId,
    weakTopicIds,
  });
}

/** Same server-authoritative grading as aptitude quizzes, with practice revalidation. */
export async function submitSmartPracticeAnswersAction(input: {
  runId: string;
  answers: { questionId: string; selectedIndex: number }[];
}): Promise<{ ok: true; result: QuizCompletion } | { ok: false; message: string }> {
  const viewer = await asStudent();
  const parsed = z
    .object({
      runId: z.guid(),
      answers: z
        .array(z.object({ questionId: z.guid(), selectedIndex: z.number().int().min(0).max(3) }))
        .min(1)
        .max(10),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, message: "Answer every question before submitting." };

  const supabase: any = await createClient();
  const [{ data: session }, run] = await Promise.all([
    supabase
      .from("smart_practice_sessions")
      .select("run_id")
      .eq("run_id", parsed.data.runId)
      .eq("student_id", viewer.userId)
      .maybeSingle(),
    getQuizRun(supabase, viewer.userId, parsed.data.runId),
  ]);
  if (!session || !run || run.status !== "in_progress") {
    return { ok: false, message: "That practice set is not open for answers." };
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

  refreshPracticePages(parsed.data.runId);
  return completed;
}
