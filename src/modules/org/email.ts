import "server-only";
import { publicEnv } from "@/lib/env";
import { emailConfigured, sendViaResend } from "@/modules/notifications/email";

/**
 * Join codes and staff invites go straight to the address the registrar gave
 * (these people may not have accounts yet). Codes are never logged.
 */
export async function emailJoinCodes(
  collegeName: string,
  items: { email: string | null; name: string; code: string }[],
): Promise<{ sent: number; skipped: number }> {
  if (!emailConfigured()) return { sent: 0, skipped: items.length };
  let sent = 0;
  for (const i of items) {
    if (!i.email) continue;
    const ok = await sendViaResend(
      i.email,
      `Your PLATO join code from ${collegeName}`,
      `Hi ${i.name},\n\n${collegeName} invited you to PLATO. Sign up with any email, then enter this one-time code on your profile:\n\n${i.code}\n\nIt expires in 30 days and works once. Do not share it.\n\n${publicEnv.NEXT_PUBLIC_SITE_URL}/signup?role=student`,
    );
    if (ok) sent++;
  }
  return { sent, skipped: items.length - sent };
}

export async function emailStaffInvite(collegeName: string, email: string, link: string): Promise<boolean> {
  if (!emailConfigured()) return false;
  return sendViaResend(
    email,
    `You're invited to ${collegeName} on PLATO`,
    `${collegeName} invited you to join their placement team on PLATO.\n\nSign up (as College) or log in with this email address, then open:\n${link}\n\nThe link expires in 7 days.`,
  );
}
