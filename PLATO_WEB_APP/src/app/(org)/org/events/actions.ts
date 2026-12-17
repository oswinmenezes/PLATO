"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { echoValues, type FormState } from "@/lib/forms";
import { fieldErrors } from "@/lib/schemas/request";
import { createClient } from "@/lib/supabase/server";
import { readEventQuestions } from "@/modules/events/assessment-questions";
import { eventFormSchema } from "@/modules/events/schemas";
import { cancelEvent, createOrgEvent, publishResults, replaceEventQuestions, saveResults, updateEvent } from "@/modules/events/service";

const asOrgStaff = () => assertAccess({ accountTypes: ["org_staff"], approved: true });
const idSchema = z.guid();
const badId = { status: "error", message: "Event not found." } as const;

// Only the two org-facing types.
const orgEventSchema = eventFormSchema.superRefine((val, ctx) => {
  if (val.kind !== "mcq_contest" && val.kind !== "other") {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid event type", path: ["kind"] });
  }
});

export async function createOrgEventAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asOrgStaff();
  const values = echoValues(formData);
  const parsed = orgEventSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const { questions, error } = await readEventQuestions(parsed.data.kind, formData);
  if (error) return { status: "error", message: error, values };
  if (parsed.data.kind === "mcq_contest" && questions.length === 0 && parsed.data.intent === "publish") {
    return { status: "error", message: "Add at least one MCQ question before publishing an assessment (manually or via PDF).", values };
  }

  const supabase = await createClient();
  const r = await createOrgEvent(supabase, viewer.org!.id, parsed.data, viewer.timezone, "org", questions);
  if (!r.ok) return { status: "error", message: r.message, values };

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

  const { questions, error } = await readEventQuestions(parsed.data.kind, formData);
  if (error) return { status: "error", message: error, values };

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
