"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { echoValues, type FormState } from "@/lib/forms";
import { fieldErrors } from "@/lib/schemas/request";
import { createClient } from "@/lib/supabase/server";
import { eventFormSchema } from "@/modules/events/schemas";
import { cancelEvent, publishResults, replaceEventQuestions, saveResults, updateEvent, type EventQuestion } from "@/modules/events/service";

const asCompanyStaff = () => assertAccess({ accountTypes: ["company_staff"], approved: true });
const idSchema = z.guid();
const badId = { status: "error", message: "Event not found." } as const;

const companyEventSchema = z.object({
  title: eventFormSchema.shape.title,
  description: eventFormSchema.shape.description,
  kind: z.enum(["mcq_contest", "other"]),
  mode: eventFormSchema.shape.mode,
  location: eventFormSchema.shape.location,
  joinUrl: eventFormSchema.shape.joinUrl,
  startsAt: eventFormSchema.shape.startsAt,
  endsAt: eventFormSchema.shape.endsAt,
  registrationClosesAt: eventFormSchema.shape.registrationClosesAt,
  capacity: eventFormSchema.shape.capacity,
  intent: eventFormSchema.shape.intent,
}).refine((v) => v.endsAt > v.startsAt, { message: "The event must end after it starts.", path: ["endsAt"] })
  .refine((v) => v.registrationClosesAt <= v.startsAt, {
    message: "Registration must close before the event starts.",
    path: ["registrationClosesAt"],
  })
  .refine((v) => v.mode === "online" || v.location, { message: "Enter the venue for an offline event.", path: ["location"] });

const questionSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  options: z.array(z.string().trim().min(1).max(500)).min(2).max(6),
  correctIndex: z.coerce.number().int().min(0),
  explanation: z.string().trim().max(2000).optional().default(""),
}).refine((q) => q.correctIndex < q.options.length, { message: "Correct answer must match an option." });

const questionsSchema = z.array(questionSchema).max(200);

export async function createCompanyEvent(
  supabase: any,
  companyId: string,
  input: any,
  tz: string,
): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const toUtc = (local: string) => {
    if (!local) return new Date().toISOString();
    return new Date(local).toISOString();
  };
  const { data, error } = await supabase
    .from("events")
    .insert({
      title: input.title,
      description: input.description,
      kind: input.kind,
      owner_type: "company",
      owner_id: companyId,
      mode: input.mode,
      location: input.location ?? null,
      join_url: input.joinUrl ?? null,
      starts_at: toUtc(input.startsAt),
      ends_at: toUtc(input.endsAt),
      registration_closes_at: toUtc(input.registrationClosesAt),
      capacity: input.capacity ?? null,
      status: input.intent === "publish" ? "published" : "draft",
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, message: "Could not create the event." };
  return { ok: true, id: data.id };
}

function parseQuestions(formData: FormData): { questions: EventQuestion[]; error?: string } {
  const raw = formData.get("questionsJson");
  if (typeof raw !== "string" || !raw.trim()) return { questions: [] };
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return { questions: [], error: "Questions data is invalid." }; }
  const res = questionsSchema.safeParse(parsed);
  if (!res.success) return { questions: [], error: "Some questions are invalid." };
  return { questions: res.data };
}

export async function createCompanyEventAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asCompanyStaff();
  const values = echoValues(formData);
  const parsed = companyEventSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const manual = parseQuestions(formData);
  if (manual.error) return { status: "error", message: manual.error, values };
  const questions = manual.questions;
  if (parsed.data.kind === "mcq_contest" && questions.length === 0 && parsed.data.intent === "publish") {
    return { status: "error", message: "Add at least one MCQ question before publishing an assessment.", values };
  }

  const supabase = await createClient();
  const r = await createCompanyEvent(supabase, viewer.company!.id, parsed.data, viewer.timezone);
  if (!r.ok) return { status: "error", message: r.message, values };

  if (parsed.data.kind === "mcq_contest" && questions.length > 0) {
    const qr = await replaceEventQuestions(supabase, r.id, questions);
    if (!qr.ok) return { status: "error", message: `Event created, but questions were not saved: ${qr.message}`, values };
  }

  redirect(`/company/events/${r.id}`);
}
