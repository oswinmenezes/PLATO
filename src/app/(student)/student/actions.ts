"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { echoValues, type FormState } from "@/lib/forms";
import { fieldErrors } from "@/lib/schemas/request";
import { createClient } from "@/lib/supabase/server";
import {
  joinCodeSchema,
  onboardingSchema,
  profileDetailsSchema,
  selfReportedAcademicsSchema,
  submitDocumentSchema,
  targetCompanySchema,
} from "@/modules/student/schemas";
import {
  addTargetCompany,
  completeOnboarding,
  redeemJoinCode,
  redeemJoinCodeFor,
  removeTargetCompany,
  saveSelfReportedAcademics,
  submitVerificationDocument,
  updateProfileDetails,
} from "@/modules/student/service";

const asStudent = () => assertAccess({ accountTypes: ["student"] });

function parseJson(value: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(value ?? ""));
  } catch {
    return undefined;
  }
}

export async function completeOnboardingAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asStudent();
  const parsed = onboardingSchema.safeParse({
    domains: formData.getAll("domains"),
    targets: parseJson(formData.get("targets")) ?? [],
  });
  const values = { domains: formData.getAll("domains").join(",") };
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const result = await completeOnboarding(supabase, viewer.userId, parsed.data);
  if (!result.ok) return { status: "error", message: result.message, values };
  // The router may hold a cached "/student -> onboarding" redirect from before.
  revalidatePath("/student", "layout");
  redirect("/student");
}

export async function updateDetailsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asStudent();
  // Checkbox groups repeat the key, so echo them joined.
  const values = { ...echoValues(formData), domains: formData.getAll("domains").join(",") };
  const parsed = profileDetailsSchema.safeParse({ ...Object.fromEntries(formData), domains: formData.getAll("domains") });
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const result = await updateProfileDetails(supabase, viewer.userId, parsed.data);
  if (!result.ok) return { status: "error", message: result.message, values };
  refresh();
  return { status: "success", message: result.message };
}

export async function addTargetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asStudent();
  const values = echoValues(formData);
  const parsed = targetCompanySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const result = await addTargetCompany(supabase, viewer.userId, parsed.data);
  if (!result.ok) return { status: "error", message: result.message, values };
  refresh();
  return { status: "success", message: "Company added." };
}

export async function removeTargetAction(id: string): Promise<void> {
  const viewer = await asStudent();
  const supabase = await createClient();
  await removeTargetCompany(supabase, viewer.userId, id);
  refresh();
}

export async function saveAcademicsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asStudent();
  const values = echoValues(formData);
  const parsed = selfReportedAcademicsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const result = await saveSelfReportedAcademics(supabase, viewer.userId, parsed.data);
  if (!result.ok) return { status: "error", message: result.message, values };
  refresh();
  return { status: "success", message: result.message };
}

export async function redeemCodeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await asStudent();
  const parsed = joinCodeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error) };

  // The code is passed straight to the database (hashed there) and never logged.
  const supabase = await createClient();
  const result = await redeemJoinCode(supabase, parsed.data.code);
  if (!result.ok) return { status: "error", message: result.message };
  refresh();
  return { status: "success", message: result.message };
}

export async function submitDocumentAction(input: { docType: string; storagePath: string }): Promise<FormState> {
  const viewer = await asStudent();
  const parsed = submitDocumentSchema.safeParse(input);
  if (!parsed.success || !parsed.data.storagePath.startsWith(`${viewer.userId}/`)) {
    return { status: "error", message: "Choose a document type and file." };
  }
  const supabase = await createClient();
  const result = await submitVerificationDocument(supabase, parsed.data.docType, parsed.data.storagePath);
  if (!result.ok) return { status: "error", message: result.message };
  refresh();
  return { status: "success", message: result.message };
}

export async function redeemForOrgAction(orgId: string, code: string): Promise<FormState> {
  await asStudent();
  const parsedOrg = z.guid().safeParse(orgId);
  const parsedCode = joinCodeSchema.safeParse({ code });
  if (!parsedOrg.success) return { status: "error", fieldErrors: { org: "Choose your organization." } };
  if (!parsedCode.success) return { status: "error", fieldErrors: fieldErrors(parsedCode.error) };
  const supabase = await createClient();
  const r = await redeemJoinCodeFor(supabase, parsedOrg.data, parsedCode.data.code);
  if (!r.ok) return { status: "error", message: r.message };
  refresh();
  return { status: "success", message: r.message };
}
