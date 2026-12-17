"use server";

import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { directory } from "@/modules/gamification/discovery";

export async function searchStudentsAction(query: string, offset = 0) {
  const viewer = await assertAccess({ approved: true });
  if (typeof query !== "string" || !Number.isSafeInteger(offset) || offset < 0) return null;
  return directory(await createClient(), viewer, query.trim().slice(0, 100), offset);
}
