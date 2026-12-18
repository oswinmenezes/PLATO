"use server";

import { refresh } from "next/cache";
import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export async function setCodingTestMode(enabled: boolean) {
  await assertAccess({ accountTypes: ["platform_admin"] });
  if (typeof enabled !== "boolean") return false;
  const { data, error } = await (await createClient()).rpc("coding_test_mode", { p_enabled: enabled });
  if (error || data !== enabled) return false;
  refresh();
  return true;
}
