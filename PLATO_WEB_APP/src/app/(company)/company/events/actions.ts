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
import { createOrgEvent, publishResults } from "@/modules/events/service";

const asCompanyStaff = () => assertAccess({ accountTypes: ["company_staff"], approved: true });
const companyEventSchema = eventFormSchema.refine((v) => v.kind !== "mock_session", {
  path: ["kind"],
  message: "Choose an assessment or listing.",
});

export async function createCompanyEventAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asCompanyStaff();
  const values = echoValues(formData);
  const parsed = companyEventSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const { questions, error } = await readEventQuestions(parsed.data.kind, formData);
  if (error) return { status: "error", message: error, values };
  if (parsed.data.kind === "mcq_contest" && questions.length === 0 && parsed.data.intent === "publish") {
    return { status: "error", message: "Add at least one MCQ question before publishing an assessment.", values };
  }

  const supabase = await createClient();
  const r = await createOrgEvent(supabase, viewer.company!.id, parsed.data, viewer.timezone, "company", questions);
  if (!r.ok) return { status: "error", message: r.message, values };

  redirect(`/company/events/${r.id}`);
}

export async function publishCompanyResultsAction(eventId: string): Promise<FormState> {
  await asCompanyStaff();
  if (!z.guid().safeParse(eventId).success) return { status: "error", message: "Event not found." };
  const result = await publishResults(await createClient(), eventId);
  if (result.ok) refresh();
  return { status: result.ok ? "success" : "error", message: result.message };
}
