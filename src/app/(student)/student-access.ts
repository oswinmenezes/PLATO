import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { isOnboarded } from "@/modules/student/service";

// Share this check between the layout and dashboard only within the current render.
export const requireOnboardedStudent = cache(async () => {
  const viewer = await requireStudent();
  const supabase = await createClient();
  if (!(await isOnboarded(supabase, viewer.userId))) redirect("/welcome");
  return { viewer, supabase };
});
