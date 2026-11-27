"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { echoValues, type FormState } from "@/lib/forms";
import { fieldErrors } from "@/lib/schemas/request";
import { createClient } from "@/lib/supabase/server";
import { jobFormSchema, statusChangeSchema } from "@/modules/recruitment/schemas";
import { createJob, resumeSignedUrl, setApplicationStatus, updateJob } from "@/modules/recruitment/service";

const asCompany = () => assertAccess({ accountTypes: ["company_staff"], approved: true });

export async function createJobAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asCompany();
  const values = echoValues(formData);
  const parsed = jobFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };
  const supabase = await createClient();
  const r = await createJob(supabase, viewer.company!.id, parsed.data, viewer.timezone);
  if (!r.ok) return { status: "error", message: r.message, values };
  redirect(`/company/jobs/${r.id}`);
}

export async function updateJobAction(jobId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asCompany();
  const id = z.guid().safeParse(jobId);
  if (!id.success) return { status: "error", message: "Job not found." };
  const values = echoValues(formData);
  const parsed = jobFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };
  const supabase = await createClient();
  const r = await updateJob(supabase, id.data, parsed.data, viewer.timezone);
  if (!r.ok) return { status: "error", message: r.message, values };
  refresh();
  return { status: "success", message: r.message };
}

export async function setStatusAction(input: {
  applicationId: string;
  status: string;
  note?: string;
  scheduledAt?: string;
}): Promise<FormState> {
  const viewer = await asCompany();
  const parsed = statusChangeSchema.safeParse(input);
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Choose a stage." };
  const supabase = await createClient();
  const r = await setApplicationStatus(supabase, parsed.data, viewer.timezone);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

/** 5-minute link to an applicant's resume (storage RLS checks consent too). */
export async function resumeUrlAction(path: string): Promise<string | null> {
  await asCompany();
  const supabase = await createClient();
  return resumeSignedUrl(supabase, String(path));
}
