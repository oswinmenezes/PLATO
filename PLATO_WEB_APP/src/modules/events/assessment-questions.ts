import "server-only";
import { z } from "zod";
import type { EventKind } from "./schemas";
import type { EventQuestion } from "./service";

type Result = { questions: EventQuestion[]; error?: string };

const questionSchema = z
  .object({
    prompt: z.string().trim().min(1).max(2000),
    options: z.array(z.string().trim().min(1).max(500)).min(2).max(6),
    correctIndex: z.number().int().min(0),
    explanation: z.string().trim().max(2000).optional().default(""),
  })
  .refine((q) => q.correctIndex < q.options.length);

function validate(questions: unknown): Result {
  if (!Array.isArray(questions)) return { questions: [], error: "Questions data is invalid." };
  if (questions.length > 200) return { questions: [], error: "Use at most 200 questions per assessment." };
  const validated: EventQuestion[] = [];
  for (const [i, question] of questions.entries()) {
    const parsed = questionSchema.safeParse(question);
    if (!parsed.success) {
      return {
        questions: [],
        error: `Check question ${i + 1}. Enter a prompt, at least two options and select a filled option as correct.`,
      };
    }
    validated.push(parsed.data);
  }
  return { questions: validated };
}

function readText(text: string): Result {
  const source = text.replace(/\r/g, "\n");
  const markers = [...source.matchAll(/(?:\bQ(?:uestion)?\s*\d+[.):]?|^[ \t]*\d+[.)])\s+/gim)];
  if (!markers.length) {
    return {
      questions: [],
      error:
        "No numbered questions found. Use a text PDF starting each question with Q1., Q2., and so on, or enter questions manually.",
    };
  }
  const questions: EventQuestion[] = [];
  for (const [i, marker] of markers.entries()) {
    const block = source.slice(marker.index + marker[0].length, markers[i + 1]?.index).trim();
    const answers = [...block.matchAll(/(?:^|\s)Answer\s*[:-]\s*\(?([A-D])\b/gi)];
    const answer = answers[0];
    const body = block.slice(0, answer?.index);
    // Prefer A) or (A) so a prompt ending with "A." isn't treated as an option.
    const labels = /(?:^|\s)\(?A\)/i.test(body)
      ? [...body.matchAll(/(?:^|\s)\(?([A-D])\)/gi)]
      : [...body.matchAll(/(?:^|\s)([A-D])[.:]/gi)];
    const correctIndex = labels.findIndex((label) => label[1].toUpperCase() === answer?.[1].toUpperCase());
    // Never guess the answer key or silently publish a subset of the PDF.
    if (answers.length !== 1 || correctIndex < 0 || labels.some((label, j) => label[1].toUpperCase() !== "ABCD"[j])) {
      return {
        questions: [],
        error: `Check PDF question ${i + 1}. Label options A), B), etc. and include the correct letter, for example “Answer: B”.`,
      };
    }
    const prompt = body.slice(0, labels[0].index).trim();
    const options = labels.map((label, j) => body.slice(label.index + label[0].length, labels[j + 1]?.index).trim());
    questions.push({ prompt, options, correctIndex });
  }
  return validate(questions);
}

export async function readEventQuestions(kind: EventKind, formData: FormData): Promise<Result> {
  if (kind !== "mcq_contest") return { questions: [] };
  const raw = formData.get("questionsJson");
  if (typeof raw === "string" && raw.trim()) {
    try {
      const manual = validate(JSON.parse(raw));
      if (manual.error || manual.questions.length) return manual;
    } catch {
      return { questions: [], error: "Questions data is invalid." };
    }
  }

  const file = formData.get("questionsPdf");
  if (!(file instanceof File) || file.size === 0) return { questions: [] };
  if (file.type !== "application/pdf") return { questions: [], error: "Questions file must be a PDF." };
  if (file.size > 5 * 1024 * 1024) return { questions: [], error: "PDF is too large (max 5 MB)." };
  try {
    const { extractText } = await import("unpdf");
    const { text } = await extractText(new Uint8Array(await file.arrayBuffer()), { mergePages: true });
    return readText(text);
  } catch {
    return { questions: [], error: "Could not read the PDF. Upload an unlocked text PDF or enter questions manually." };
  }
}
