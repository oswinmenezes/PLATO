"use server";

import { refresh, revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { echoValues, type FormState } from "@/lib/forms";
import { fieldErrors } from "@/lib/schemas/request";
import { createClient } from "@/lib/supabase/server";
import { applySchema } from "@/modules/recruitment/schemas";
import { applyToJob, withdrawApplication } from "@/modules/recruitment/service";

export async function applyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await assertAccess({ accountTypes: ["student"] });
  const values = echoValues(formData, ["consent"]);
  const parsed = applySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fe = fieldErrors(parsed.error);
    return { status: "error", fieldErrors: fe, values, message: fe.resumePath ? "Upload your resume first." : undefined };
  }
  if (!parsed.data.resumePath.startsWith(`${viewer.userId}/`)) return { status: "error", message: "Upload your resume first." };

  const supabase = await createClient();
  const r = await applyToJob(supabase, parsed.data);
  if (!r.ok) {
    return { status: "error", message: [r.message, ...(r.reasons ?? [])].join(" "), values };
  }
  revalidatePath("/student/applications");
  refresh();
  return { status: "success", message: r.message };
}

export async function withdrawAction(applicationId: string): Promise<FormState> {
  await assertAccess({ accountTypes: ["student"] });
  const id = z.guid().safeParse(applicationId);
  if (!id.success) return { status: "error", message: "Application not found." };
  const supabase = await createClient();
  const r = await withdrawApplication(supabase, id.data);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}
