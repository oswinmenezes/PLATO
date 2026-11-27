"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import type { FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { applyForSkillBadge, withdrawSkillBadge } from "@/modules/gamification/skill-badges";

const asStudent = () => assertAccess({ accountTypes: ["student"] });

export async function applyBadgeAction(slug: string): Promise<FormState> {
  const viewer = await asStudent();
  const s = z.string().regex(/^[a-z0-9-]{1,60}$/).safeParse(slug);
  if (!s.success) return { status: "error", message: "Unknown badge." };
  const r = await applyForSkillBadge(await createClient(), viewer.userId, s.data);
  revalidatePath("/student/badges");
  return { status: r.ok ? "success" : "error", message: r.message };
}

export async function withdrawBadgeAction(applicationId: string): Promise<FormState> {
  const viewer = await asStudent();
  const id = z.guid().safeParse(applicationId);
  if (!id.success) return { status: "error", message: "Unknown application." };
  const ok = await withdrawSkillBadge(await createClient(), viewer.userId, id.data);
  revalidatePath("/student/badges");
  return ok ? { status: "success", message: "Application withdrawn." } : { status: "error", message: "Could not withdraw." };
}
