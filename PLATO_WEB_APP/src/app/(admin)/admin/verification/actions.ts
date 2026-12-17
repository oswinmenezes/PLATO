"use server";

import { refresh } from "next/cache";
import { assertAccess } from "@/lib/auth/guards";
import type { FormState } from "@/lib/forms";
import { decisionSchema, fieldErrors } from "@/lib/schemas/request";
import { createClient } from "@/lib/supabase/server";
import { decideCompany } from "@/modules/company/service";
import { decideOrganization } from "@/modules/org/service";
import { documentSignedUrl, reviewDocument } from "@/modules/student/service";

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

/** Approve or reject an independent student's document (verifies their academics on approval). */
export async function reviewDocumentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await assertAccess({ accountTypes: ["platform_admin"] });
  const parsed = decisionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const result = await reviewDocument(supabase, parsed.data);
  if (!result.ok) return { status: "error", message: result.message };
  refresh();
  return {
    status: "success",
    message: parsed.data.decision === "approved" ? "Approved. Academics are now verified." : "Rejected. The student can fix and resubmit.",
  };
}

/** A 5-minute link to open a private document (admins only; storage RLS enforces it too). */
export async function documentUrlAction(storagePath: string): Promise<string | null> {
  await assertAccess({ accountTypes: ["platform_admin"] });
  const supabase = await createClient();
  return documentSignedUrl(supabase, storagePath);
}
