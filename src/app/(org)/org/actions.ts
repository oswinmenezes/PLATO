"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { publicEnv } from "@/lib/env";
import type { FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { emailConfigured } from "@/modules/notifications/email";
import { emailJoinCodes, emailStaffInvite } from "@/modules/org/email";
import { ROSTER_MAX_ROWS, rosterRowSchema } from "@/modules/org/roster";
import {
  changeRole,
  createInvite,
  getMyOrganization,
  importRoster,
  recordHistory,
  regenerateCode,
  removeMember,
  revokeCode,
  revokeInvite,
  setAffiliationStatus,
  updateRecord,
  type HistoryEntry,
  type ImportResult,
} from "@/modules/org/service";

const asRegistrar = () => assertAccess({ accountTypes: ["org_staff"], approved: true, orgRoles: ["registrar"] });
const asStaff = () => assertAccess({ accountTypes: ["org_staff"], approved: true });
const id = z.guid();

async function collegeName(userId: string) {
  return (await getMyOrganization(await createClient(), userId))?.name ?? "Your college";
}

export type ImportOutcome =
  | { ok: false; message: string }
  | {
      ok: true;
      results: Omit<ImportResult, "code">[];
      emailed: number;
      /** Only when email is not configured: codes to hand out, shown once. */
      codes: { usn: string; name: string; email: string | null; code: string }[];
    };

export async function importRosterAction(rows: unknown[], reason?: string): Promise<ImportOutcome> {
  const viewer = await asRegistrar();
  const parsed = z.array(rosterRowSchema).min(1).max(ROSTER_MAX_ROWS).safeParse(rows);
  if (!parsed.success) return { ok: false, message: "Some rows are invalid. Fix them and try again." };
  const supabase = await createClient();
  const r = await importRoster(supabase, viewer.org!.id, parsed.data, reason?.trim() || undefined);
  if (!r.ok) return r;

  const created = r.results.filter((x) => x.code);
  const codes = created.map((x) => ({ usn: x.usn, name: x.name ?? "", email: x.email ?? null, code: x.code! }));
  let emailed = 0;
  if (emailConfigured()) {
    emailed = (await emailJoinCodes(await collegeName(viewer.userId), codes)).sent;
  }
  refresh();
  return {
    ok: true,
    // Codes never go back to the browser inside results.
    results: r.results.map((x) => ({ row: x.row, usn: x.usn, result: x.result, error: x.error, record_id: x.record_id })),
    emailed,
    codes: emailConfigured() ? codes.filter((c) => !c.email) : codes,
  };
}

export async function newCodeAction(recordId: string): Promise<FormState & { code?: string }> {
  const viewer = await asRegistrar();
  if (!id.safeParse(recordId).success) return { status: "error", message: "Not found." };
  const r = await regenerateCode(await createClient(), recordId);
  if (!r.ok || !r.code) return { status: "error", message: r.message ?? "Could not create a new code." };
  refresh();
  if (emailConfigured() && r.email) {
    await emailJoinCodes(await collegeName(viewer.userId), [{ email: r.email, name: r.name ?? "", code: r.code }]);
    return { status: "success", message: `New code emailed to ${r.email}. The old code no longer works.` };
  }
  return { status: "success", message: "New code created. The old code no longer works. Copy it now; it won't be shown again.", code: r.code };
}

export async function revokeCodeAction(recordId: string): Promise<FormState> {
  await asRegistrar();
  if (!id.safeParse(recordId).success) return { status: "error", message: "Not found." };
  const r = await revokeCode(await createClient(), recordId);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

const editSchema = z.object({
  id: z.guid(),
  legalName: z.string().trim().min(2).max(120),
  email: z.union([z.literal(""), z.email()]),
  department: z.string().trim().min(2).max(120),
  graduationDate: z.iso.date(),
  cgpa: z.coerce.number().min(0).max(10),
  backlogs: z.coerce.number().int().min(0).max(100),
  reason: z.string().trim().max(500).optional(),
});

export async function editRecordAction(input: unknown): Promise<FormState> {
  await asRegistrar();
  const parsed = editSchema.safeParse(input);
  if (!parsed.success) return { status: "error", message: "Check the values (CGPA 0-10, valid date)." };
  const r = await updateRecord(await createClient(), parsed.data);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

export async function historyAction(recordId: string): Promise<HistoryEntry[]> {
  await asStaff();
  if (!id.safeParse(recordId).success) return [];
  return recordHistory(await createClient(), recordId);
}

export async function affiliationAction(affiliationId: string, status: "graduated" | "ended", reason?: string): Promise<FormState> {
  await asRegistrar();
  if (!id.safeParse(affiliationId).success || !["graduated", "ended"].includes(status)) {
    return { status: "error", message: "Not found." };
  }
  const r = await setAffiliationStatus(await createClient(), affiliationId, status, reason);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

// Staff -------------------------------------------------------------------------

export async function inviteStaffAction(email: string, role: string): Promise<FormState & { link?: string }> {
  const viewer = await asRegistrar();
  const parsed = z.object({ email: z.email().max(254), role: z.enum(["registrar", "placement_officer"]) }).safeParse({ email, role });
  if (!parsed.success) return { status: "error", message: "Enter a valid email and role." };
  const r = await createInvite(await createClient(), viewer.org!.id, parsed.data.email, parsed.data.role);
  if (!r.ok || !r.token) return { status: "error", message: r.message ?? "Could not create the invite." };
  const link = new URL(`/invite/${r.token}`, publicEnv.NEXT_PUBLIC_SITE_URL).toString();
  refresh();
  if (await emailStaffInvite(await collegeName(viewer.userId), parsed.data.email, link)) {
    return { status: "success", message: `Invite emailed to ${parsed.data.email}.` };
  }
  return { status: "success", message: "Invite created. Send this link to them; it won't be shown again.", link };
}

export async function revokeInviteAction(inviteId: string): Promise<FormState> {
  await asRegistrar();
  if (!id.safeParse(inviteId).success) return { status: "error", message: "Not found." };
  const ok = await revokeInvite(await createClient(), inviteId);
  if (ok) refresh();
  return { status: ok ? "success" : "error", message: ok ? "Invite revoked." : "Could not revoke." };
}

export async function removeStaffAction(userId: string): Promise<FormState> {
  const viewer = await asRegistrar();
  if (!id.safeParse(userId).success) return { status: "error", message: "Not found." };
  const r = await removeMember(await createClient(), viewer.org!.id, userId);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

export async function changeRoleAction(userId: string, role: string): Promise<FormState> {
  const viewer = await asRegistrar();
  const parsed = z.object({ userId: z.guid(), role: z.enum(["registrar", "placement_officer"]) }).safeParse({ userId, role });
  if (!parsed.success) return { status: "error", message: "Choose a role." };
  const r = await changeRole(await createClient(), viewer.org!.id, parsed.data.userId, parsed.data.role);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}
