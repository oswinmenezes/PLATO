"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { echoValues, type FormState } from "@/lib/forms";
import { fieldErrors } from "@/lib/schemas/request";
import { createClient } from "@/lib/supabase/server";
import { eventFormSchema } from "@/modules/events/schemas";
import { cancelEvent, createOrgEvent, publishResults, replaceEventQuestions, saveResults, updateEvent, type EventQuestion } from "@/modules/events/service";

const asOrgStaff = () => assertAccess({ accountTypes: ["org_staff"], approved: true });
const idSchema = z.guid();
const badId = { status: "error", message: "Event not found." } as const;

// Only the two org-facing types.
const orgEventSchema = eventFormSchema.superRefine((val, ctx) => {
  if (val.kind !== "mcq_contest" && val.kind !== "other") {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid event type", path: ["kind"] });
  }
});

const questionSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  options: z.array(z.string().trim().min(1).max(500)).min(2).max(6),
  correctIndex: z.coerce.number().int().min(0),
  explanation: z.string().trim().max(2000).optional().default(""),
}).refine((q) => q.correctIndex < q.options.length, { message: "Correct answer must match an option." });

const questionsSchema = z.array(questionSchema).max(200);

function parseQuestions(formData: FormData): { questions: EventQuestion[]; error?: string } {
  const raw = formData.get("questionsJson");
  if (typeof raw !== "string" || !raw.trim()) return { questions: [] };
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return { questions: [], error: "Questions data is invalid." }; }
  const res = questionsSchema.safeParse(parsed);
  if (!res.success) return { questions: [], error: "Some questions are invalid. Check each question, options, and correct answer." };
  return { questions: res.data };
}

async function parsePdfQuestions(formData: FormData): Promise<{ questions: EventQuestion[]; error?: string }> {
  const file = formData.get("questionsPdf");
  if (!(file instanceof File) || file.size === 0) return { questions: [] };
  if (file.type !== "application/pdf") return { questions: [], error: "Questions file must be a PDF." };
  if (file.size > 5 * 1024 * 1024) return { questions: [], error: "PDF is too large (max 5 MB)." };
  // Best-effort extraction: pull text and parse simple "Q... A) B) C) D) Answer:" patterns.
  const buf = Buffer.from(await file.arrayBuffer());
  const text = buf.toString("latin1");
  // Extract readable strings (simple heuristic; avoids a hard pdf-parse dependency).
  const chunks = text.match(/\(([^)]{2,})\)|<([^>]{2,})>/g)?.map((s) => s.replace(/[()<>]/g, "")) ?? [];
  const joined = chunks.join(" ").replace(/\s+/g, " ").trim();
  // Fallback: try to split by question markers in the raw-ish text
  const source = joined.length > 40 ? joined : text.replace(/[^\x20-\x7E\n]/g, " ").replace(/\s+/g, " ");
  const blocks = source.split(/(?=\b(?:Q\s*\d+[\.\):]|Question\s*\d+))/i).map((b) => b.trim()).filter(Boolean);
  const out: EventQuestion[] = [];
  for (const block of blocks) {
    const optMatches = [...block.matchAll(/(?:^|\s)([A-D])[\).\:]\s*([^\nA-D][^A-D]*?)(?=\s+[A-D][\).\:]\s|\s+Answer\s*:|\s*$)/gi)];
    if (optMatches.length < 2) continue;
    const firstOpt = optMatches[0];
    const prompt = block.slice(0, firstOpt.index).replace(/^(?:Q\s*\d+[\.\):]|Question\s*\d+[\.\):])\s*/i, "").trim();
    if (!prompt) continue;
    const options = optMatches.map((m) => m[2].trim()).filter(Boolean);
    const ans = block.match(/Answer\s*[:\-]\s*([A-D])/i)?.[1]?.toUpperCase();
    const correctIndex = ans ? (ans.charCodeAt(0) - 65) : 0;
    if (options.length >= 2) out.push({ prompt, options, correctIndex: Math.min(correctIndex, options.length - 1) });
  }
  if (out.length === 0) {
    return { questions: [], error: "Could not read MCQ questions from the PDF. Add questions manually (you can still upload the PDF as reference). " };
  }
  return { questions: out };
}

export async function createOrgEventAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asOrgStaff();
  const values = echoValues(formData);
  const parsed = orgEventSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const manual = parseQuestions(formData);
  if (manual.error) return { status: "error", message: manual.error, values };
  let questions = manual.questions;
  if (parsed.data.kind === "mcq_contest" && questions.length === 0) {
    const fromPdf = await parsePdfQuestions(formData);
    if (fromPdf.error) return { status: "error", message: fromPdf.error, values };
    questions = fromPdf.questions;
  }
  if (parsed.data.kind === "mcq_contest" && questions.length === 0 && parsed.data.intent === "publish") {
    return { status: "error", message: "Add at least one MCQ question before publishing an assessment (manually or via PDF).", values };
  }

  const supabase = await createClient();
  const r = await createOrgEvent(supabase, viewer.org!.id, parsed.data, viewer.timezone);
  if (!r.ok) return { status: "error", message: r.message, values };

  if (parsed.data.kind === "mcq_contest" && questions.length > 0) {
    const qr = await replaceEventQuestions(supabase, r.id, questions);
    if (!qr.ok) return { status: "error", message: `Event created, but questions were not saved: ${qr.message}`, values };
  }

  redirect(`/org/events/${r.id}`);
}

export async function updateOrgEventAction(eventId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asOrgStaff();
  const parsedId = idSchema.safeParse(eventId);
  if (!parsedId.success) return badId;
  const id = parsedId.data;
  const values = echoValues(formData);
  const parsed = orgEventSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const manual = parseQuestions(formData);
  if (manual.error) return { status: "error", message: manual.error, values };
  let questions = manual.questions;
  if (parsed.data.kind === "mcq_contest" && questions.length === 0) {
    const fromPdf = await parsePdfQuestions(formData);
    if (fromPdf.error) return { status: "error", message: fromPdf.error, values };
    questions = fromPdf.questions;
  }

  const supabase = await createClient();
  const r = await updateEvent(supabase, id, parsed.data, viewer.timezone);
  if (!r.ok) return { status: "error", message: r.message, values };
  if (parsed.data.kind === "mcq_contest" && questions.length > 0) {
    const qr = await replaceEventQuestions(supabase, id, questions);
    if (!qr.ok) return { status: "error", message: qr.message, values };
  }
  refresh();
  return { status: "success", message: r.message };
}

export async function cancelOrgEventAction(eventId: string): Promise<FormState> {
  await asOrgStaff();
  const id = idSchema.safeParse(eventId);
  if (!id.success) return badId;
  const supabase = await createClient();
  const r = await cancelEvent(supabase, id.data);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

export async function saveOrgResultsAction(eventId: string, rows: unknown): Promise<FormState> {
  await asOrgStaff();
  const id = idSchema.safeParse(eventId);
  if (!id.success) return badId;
  const parsed = z.array(z.object({
    studentId: z.guid(),
    rank: z.preprocess((v) => (v === "" || v === undefined ? undefined : v), z.coerce.number().int().min(1).max(100000).optional()),
    score: z.preprocess((v) => (v === "" || v === undefined ? undefined : v), z.coerce.number().min(-999999).max(999999).optional()),
    remarks: z.preprocess((v) => (v === "" || v === undefined ? undefined : v), z.string().trim().max(500).optional()),
  })).max(5000).safeParse(rows);
  if (!parsed.success) return { status: "error", message: "Ranks must be whole numbers from 1, scores must be numbers." };
  const supabase = await createClient();
  const r = await saveResults(supabase, id.data, parsed.data);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

export async function publishOrgResultsAction(eventId: string): Promise<FormState> {
  await asOrgStaff();
  const id = idSchema.safeParse(eventId);
  if (!id.success) return badId;
  const supabase = await createClient();
  const r = await publishResults(supabase, id.data);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}
