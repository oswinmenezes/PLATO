import { z } from "zod";
import { PRACTICE_DIFFICULTIES } from "./schema";
import type { GeneratedPracticeQuestion } from "@/modules/ai/smart-practice-schema";

export const MAX_PDF_BYTES = 4 * 1024 * 1024;
export const academicRequest = z.object({
  instructions: z.string().trim().max(2000),
  difficulty: z.enum(PRACTICE_DIFFICULTIES),
});

export async function readAcademicInput(form: FormData) {
  const parsed = academicRequest.safeParse({
    instructions: form.get("instructions") ?? "",
    difficulty: form.get("difficulty"),
  });
  if (!parsed.success) return { ok: false, message: "Check the difficulty and use up to 2,000 characters." } as const;
  const file = form.get("pdf");
  if (file && (!(file instanceof File) || file.size > MAX_PDF_BYTES)) {
    return { ok: false, message: "Choose a PDF up to 4 MB." } as const;
  }
  const pdf = file instanceof File && file.name ? new Uint8Array(await file.arrayBuffer()) : null;
  if (pdf && (new TextDecoder().decode(pdf.slice(0, 5)) !== "%PDF-" ||
      !new TextDecoder().decode(pdf.slice(-1024)).includes("%%EOF"))) {
    return { ok: false, message: "This file doesn’t look like a complete PDF. Choose another file." } as const;
  }
  if (!parsed.data.instructions && !pdf) {
    return { ok: false, message: "Describe a subject or attach a PDF to start." } as const;
  }
  return { ok: true, ...parsed.data, pdf } as const;
}

export type AcademicQuestion = GeneratedPracticeQuestion & { id: string };
export function gradeAcademic(questions: AcademicQuestion[], answers: { questionId: string; selectedIndex: number }[]) {
  const choices = new Map(answers.map((a) => [a.questionId, a.selectedIndex]));
  if (answers.length !== questions.length || questions.some((q) => !choices.has(q.id))) return null;
  const results = questions.map(({ id, prompt, options, explanation, answerIndex }) => {
    const selectedIndex = choices.get(id)!;
    return { questionId: id, prompt, options, explanation, answerIndex, selectedIndex,
      correct: selectedIndex === answerIndex, source: "ai_generated" as const };
  });
  const correctCount = results.filter((q) => q.correct).length;
  return { results, correctCount, total: results.length, score: Math.round(100 * correctCount / results.length) };
}
