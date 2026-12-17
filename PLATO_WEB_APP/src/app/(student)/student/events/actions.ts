"use server";

import { desktopExam, secret } from "@/modules/events/desktop";
import { getEventForStudent } from "@/modules/events/service";
import { refresh } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import type { FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { cancelRegistration, registerForEvent } from "@/modules/events/service";

const idSchema = z.guid();

export async function registerAction(eventId: string): Promise<FormState> {
  await assertAccess({ accountTypes: ["student"] });
  const id = idSchema.safeParse(eventId);
  if (!id.success) return { status: "error", message: "Event not found." };
  const supabase = await createClient();
  const r = await registerForEvent(supabase, id.data);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

export async function cancelRegistrationAction(eventId: string): Promise<FormState> {
  await assertAccess({ accountTypes: ["student"] });
  const id = idSchema.safeParse(eventId);
  if (!id.success) return { status: "error", message: "Event not found." };
  const supabase = await createClient();
  const r = await cancelRegistration(supabase, id.data);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

export async function launchAction(id: string) {
  const viewer = await assertAccess({ accountTypes: ["student"] });
  const event = idSchema.safeParse(id).success && (await getEventForStudent(await createClient(), viewer.userId, id));
  if (!event || !event.registered || event.kind !== "mcq_contest")
    return { error: "Register for this assessment first." };
  const code = secret();
  const result = await desktopExam("issue", code, { student: viewer.userId, event: id });
  return result.error ? { error: String(result.error) } : { url: `plato-exam://launch/${code}` };
}
