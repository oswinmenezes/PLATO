import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";

/**
 * Email delivery for queued notifications (email_status = 'pending').
 * Uses Resend's HTTP API when RESEND_API_KEY and EMAIL_FROM are set;
 * otherwise queued emails are marked 'skipped' so nothing piles up.
 * Runs with the service role, only from the protected internal route.
 */
export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendViaResend(to: string, subject: string, text: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
  });
  return res.ok;
}

export async function processEmailQueue(limit = 50): Promise<{ sent: number; failed: number; skipped: number }> {
  const admin = createAdminClient();
  const { data: queued } = await admin
    .from("notifications")
    .select("id, user_id, title, body, link")
    .eq("email_status", "pending")
    .order("created_at")
    .limit(limit);
  const result = { sent: 0, failed: 0, skipped: 0 };
  if (!queued?.length) return result;

  if (!emailConfigured()) {
    await admin.from("notifications").update({ email_status: "skipped" }).in("id", queued.map((q) => q.id));
    result.skipped = queued.length;
    return result;
  }

  for (const n of queued) {
    const { data } = await admin.auth.admin.getUserById(n.user_id);
    const to = data.user?.email;
    const link = n.link ? new URL(n.link, publicEnv.NEXT_PUBLIC_SITE_URL).toString() : publicEnv.NEXT_PUBLIC_SITE_URL;
    const ok = to ? await sendViaResend(to, n.title, `${n.body}\n\n${link}\n\nYou can change email settings in PLATO.`) : false;
    await admin.from("notifications").update({ email_status: ok ? "sent" : "failed" }).eq("id", n.id);
    if (ok) result.sent++;
    else result.failed++;
  }
  return result;
}
