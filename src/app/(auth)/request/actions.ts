"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAccess } from "@/lib/auth/guards";
import { AUTH_ROUTES } from "@/lib/auth/routes";
import { echoValues, type FormState } from "@/lib/forms";
import { fieldErrors, formDataToNested } from "@/lib/schemas/request";
import { createClient } from "@/lib/supabase/server";
import { companyRequestSchema } from "@/modules/company/schemas";
import { submitCompanyRequest } from "@/modules/company/service";
import { orgRequestSchema } from "@/modules/org/schemas";
import { acceptMyInvite, submitOrganizationRequest } from "@/modules/org/service";

export async function submitOrgRequestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await assertAccess({ accountTypes: ["org_staff"] });
  const values = echoValues(formData);
  const parsed = orgRequestSchema.safeParse(formDataToNested(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const result = await submitOrganizationRequest(supabase, viewer.userId, parsed.data);
  if (!result.ok) return { status: "error", message: result.message, values };
  redirect(AUTH_ROUTES.pendingVerification);
}

export async function submitCompanyRequestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await assertAccess({ accountTypes: ["company_staff"] });
  const values = echoValues(formData);
  const parsed = companyRequestSchema.safeParse(formDataToNested(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const result = await submitCompanyRequest(supabase, viewer.userId, parsed.data);
  if (!result.ok) return { status: "error", message: result.message, values };
  redirect(AUTH_ROUTES.pendingVerification);
}

export async function acceptMyInviteAction(inviteId: string): Promise<{ ok: boolean; message: string }> {
  await assertAccess({ accountTypes: ["org_staff"] });
  if (!/^[0-9a-f-]{36}$/i.test(String(inviteId))) return { ok: false, message: "Invite not found." };
  const r = await acceptMyInvite(await createClient(), inviteId);
  if (r.ok) revalidatePath("/org", "layout");
  return r;
}
