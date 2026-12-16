import { z } from "zod";

/** Pure contracts for AI-written Smart Practice questions. No DB or LLM calls. */

export const PRACTICE_ASSESSMENTS = ["aptitude", "technical", "coding", "hr", "domain"] as const;
export const PRACTICE_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export const MAX_GENERATED_QUESTIONS = 5;

export type PracticeAssessment = (typeof PRACTICE_ASSESSMENTS)[number];
export type PracticeDifficulty = (typeof PRACTICE_DIFFICULTIES)[number];

export const smartPracticeRequestSchema = z.object({
  companyName: z.string().trim().min(1).max(120),
  companyId: z.guid().nullable().optional(),
  role: z.string().trim().max(120),
  assessment: z.enum(PRACTICE_ASSESSMENTS),
  difficulty: z.enum(PRACTICE_DIFFICULTIES),
  topicId: z.string().min(1).max(80),
  weakTopicIds: z.array(z.string().min(1).max(80)).max(6),
});
export type SmartPracticeRequest = z.output<typeof smartPracticeRequestSchema>;

export type GeneratedPracticeQuestion = {
  topicId: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
};

function clean(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function optionsOf(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length !== 4) return null;
  const options = value.map((option) => clean(option, 200));
  if (options.some((option) => option.length === 0)) return null;
  if (new Set(options.map((option) => option.toLowerCase())).size !== 4) return null;
  return options;
}

function indexOf(value: unknown): number | null {
  const parsed = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 3 ? parsed : null;
}

const llmQuestionSchema = z
  .object({
    topicId: z.unknown().optional(),
    prompt: z.unknown().optional(),
    options: z.unknown().optional(),
    answerIndex: z.unknown().optional(),
    explanation: z.unknown().optional(),
  })
  .passthrough();
const llmQuestionsSchema = z.object({ questions: z.array(llmQuestionSchema).optional().default([]) }).passthrough();

/**
 * The model is untrusted: keep only complete, four-option questions with an
 * in-range answer index and a topic from the supplied taxonomy. Both the JSON
 * shape and the answer are checked again by the database before they are used.
 */
export function normalizeGeneratedQuestions(
  raw: unknown,
  allowedTopicIds: readonly string[],
  count: number,
): { ok: true; questions: GeneratedPracticeQuestion[] } | { ok: false; message: string } {
  if (count < 0 || count > MAX_GENERATED_QUESTIONS) {
    return { ok: false, message: "An invalid number of questions was requested." };
  }
  if (count === 0) return { ok: true, questions: [] };

  const parsed = llmQuestionsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Unexpected question format." };

  const allowed = new Set(allowedTopicIds);
  const questions: GeneratedPracticeQuestion[] = [];
  const prompts = new Set<string>();
  for (const row of parsed.data.questions) {
    if (questions.length >= count) break;
    const topicId = typeof row.topicId === "string" ? row.topicId : "";
    const prompt = clean(row.prompt, 500);
    const explanation = clean(row.explanation, 800);
    const options = optionsOf(row.options);
    const answerIndex = indexOf(row.answerIndex);
    if (!allowed.has(topicId) || prompt.length < 10 || explanation.length < 5 || !options || answerIndex === null) {
      continue;
    }
    if (prompts.has(prompt.toLowerCase())) continue;
    prompts.add(prompt.toLowerCase());
    questions.push({ topicId, prompt, options, answerIndex, explanation });
  }

  return questions.length === count
    ? { ok: true, questions }
    : { ok: false, message: "The AI service did not return enough valid questions." };
}
