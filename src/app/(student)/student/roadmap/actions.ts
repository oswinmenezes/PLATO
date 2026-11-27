"use server";

import { refresh, revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import type { FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import {
  getTopicCheck,
  setSelfDone,
  startRoadmap,
  submitTopicCheck,
  type CheckQuestion,
  type CheckResult,
} from "@/modules/roadmap/service";

const asStudent = () => assertAccess({ accountTypes: ["student"] });
const topicId = z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$/).max(80);
const answersSchema = z.record(z.guid(), z.number().int().min(0).max(5)).refine((a) => Object.keys(a).length <= 20);

export async function startRoadmapAction(roadmapId: string): Promise<FormState> {
  const viewer = await asStudent();
  const id = z.guid().safeParse(roadmapId);
  if (!id.success) return { status: "error", message: "Unknown roadmap." };
  const r = await startRoadmap(await createClient(), viewer.userId, id.data);
  if (!r.ok) return { status: "error", message: r.message };
  refresh();
  return { status: "success" };
}

export async function loadCheckAction(topic: string): Promise<CheckQuestion[]> {
  await asStudent();
  const t = topicId.safeParse(topic);
  if (!t.success) return [];
  return getTopicCheck(await createClient(), t.data);
}

export async function submitCheckAction(
  topic: string,
  answers: Record<string, number>,
): Promise<{ ok: true; result: CheckResult } | { ok: false; message: string }> {
  await asStudent();
  const t = topicId.safeParse(topic);
  const a = answersSchema.safeParse(answers);
  if (!t.success || !a.success) return { ok: false, message: "Answer every question and try again." };
  const r = await submitTopicCheck(await createClient(), t.data, a.data);
  if (r.ok) {
    revalidatePath("/student/roadmap", "layout");
    revalidatePath("/student");
  }
  return r;
}

export async function setLearnedAction(lessonId: string, done: boolean): Promise<FormState> {
  const viewer = await asStudent();
  const id = z.guid().safeParse(lessonId);
  if (!id.success) return { status: "error", message: "Unknown topic." };
  const ok = await setSelfDone(await createClient(), viewer.userId, id.data, Boolean(done));
  if (!ok) return { status: "error", message: "Could not save. Please try again." };
  revalidatePath("/student/roadmap", "layout");
  revalidatePath("/student");
  return { status: "success" };
}
