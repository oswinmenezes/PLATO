"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { acceptInvite } from "@/modules/org/service";

export async function acceptInviteAction(token: string) {
  await assertAccess({ accountTypes: ["org_staff"] });
  if (typeof token !== "string" || !/^[0-9a-f]{48}$/.test(token)) {
    return { ok: false, message: "This invite link is not valid." };
  }
  const r = await acceptInvite(await createClient(), token);
  if (r.ok) revalidatePath("/org", "layout");
  return r;
}
