"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { generateAcademicQuiz } from "@/modules/ai/academic-practice";
import { readAcademicInput } from "@/modules/smart-practice/academic-schema";
import { retryAcademicQuiz, saveAcademicQuiz, submitAcademicQuiz } from "@/modules/smart-practice/academic";

const student = () => assertAccess({ accountTypes: ["student"] });
const home = "/student/practice";

function opened(id: string | null | undefined) {
  if (!id) return { ok: false, message: "Couldn’t save the quiz. Please try again." } as const;
  revalidatePath(home);
  return { ok: true, runId: id } as const;
}

export async function startAcademicQuizAction(form: FormData) {
  const viewer = await student();
  const input = await readAcademicInput(form);
  if (!input.ok) return input;
  const quiz = await generateAcademicQuiz(input);
  if (!quiz.ok) return quiz;
  return opened(await saveAcademicQuiz(viewer.userId, quiz.data.subject, input.difficulty, quiz.data.questions));
}

export async function retryAcademicQuizAction(id: string) {
  const viewer = await student();
  return opened(z.guid().safeParse(id).success ? await retryAcademicQuiz(viewer.userId, id) : null);
}

export async function submitAcademicQuizAction(input: unknown) {
  const viewer = await student();
  const parsed = z.object({
    runId: z.guid(),
    answers: z.array(z.object({ questionId: z.guid(), selectedIndex: z.number().int().min(0).max(3) })).length(5),
  }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Answer all five questions." } as const;
  const { runId, answers } = parsed.data;
  const result = await submitAcademicQuiz(viewer.userId, runId, answers);
  if (!result) return { ok: false, message: "Couldn’t submit this quiz. Refresh and try again." } as const;
  revalidatePath(home);
  revalidatePath(`${home}/${runId}`);
  return { ok: true, result } as const;
}
