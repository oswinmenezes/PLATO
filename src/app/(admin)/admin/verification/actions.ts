"use server";

import { refresh } from "next/cache";
import { assertAccess } from "@/lib/auth/guards";
import type { FormState } from "@/lib/forms";
import { decisionSchema, fieldErrors } from "@/lib/schemas/request";
import { createClient } from "@/lib/supabase/server";
import { decideCompany } from "@/modules/company/service";
import { decideOrganization } from "@/modules/org/service";

/**
 * Approve or reject a college/company request. Requires a Plato admin with
 * MFA; the database enforces the same rule, stamps the reviewer and writes
 * the audit log.
 */
export async function decideRequestAction(
  kind: "org" | "company",
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await assertAccess({ accountTypes: ["platform_admin"] });
  const parsed = decisionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const result =
    kind === "org" ? await decideOrganization(supabase, parsed.data) : await decideCompany(supabase, parsed.data);
  if (!result.ok) return { status: "error", message: result.message };

  refresh();
  return {
    status: "success",
    message: parsed.data.decision === "approved" ? "Approved." : "Rejected. They can edit and resubmit.",
  };
}
