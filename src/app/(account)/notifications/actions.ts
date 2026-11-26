"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { NOTIFICATION_CATEGORIES } from "@/modules/notifications/categories";
import { markRead, setPreference } from "@/modules/notifications/service";

export async function markReadAction(ids: string[] | "all"): Promise<boolean> {
  const viewer = await assertAccess();
  const parsed = z.union([z.literal("all"), z.array(z.guid()).max(200)]).safeParse(ids);
  if (!parsed.success) return false;
  const ok = await markRead(await createClient(), viewer.userId, parsed.data);
  if (ok) refresh();
  return ok;
}

const prefSchema = z.object({
  category: z.enum(NOTIFICATION_CATEGORIES.map((c) => c.key) as [string, ...string[]]),
  inApp: z.boolean(),
  email: z.boolean(),
});

export async function setPreferenceAction(input: unknown): Promise<boolean> {
  const viewer = await assertAccess();
  const parsed = prefSchema.safeParse(input);
  if (!parsed.success) return false;
  return setPreference(await createClient(), viewer.userId, parsed.data as Parameters<typeof setPreference>[2]);
}
