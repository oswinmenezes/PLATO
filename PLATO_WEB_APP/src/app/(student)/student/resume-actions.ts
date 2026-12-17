"use server";

import { refresh } from "next/cache";
import { assertAccess } from "@/lib/auth/guards";
import type { FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { saveProfileResume } from "@/modules/recruitment/service";

export async function saveResumeAction(path: string): Promise<FormState> {
  const viewer = await assertAccess({ accountTypes: ["student"] });
  const supabase = await createClient();
  const r = await saveProfileResume(supabase, viewer.userId, String(path));
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}
