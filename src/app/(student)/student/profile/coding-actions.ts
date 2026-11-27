"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import type { FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import {
  HANDLE_RE,
  PLATFORMS,
  refreshProfile,
  removeProfile,
  saveHandle,
  verifyProfile,
} from "@/modules/student/coding-profiles";

const asStudent = () => assertAccess({ accountTypes: ["student"] });
const platform = z.enum(PLATFORMS);
const handle = z
  .string()
  .trim()
  .transform((h) => h.replace(/^@/, "").replace(/^https?:\/\/(www\.)?(leetcode\.com\/(u\/)?|github\.com\/)/i, "").replace(/\/+$/, ""))
  .pipe(z.string().regex(HANDLE_RE, "Enter just your username, for example asha_rao."));

function done(r: { ok: boolean; message: string }): FormState {
  refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

export async function saveHandleAction(p: string, h: string): Promise<FormState> {
  const viewer = await asStudent();
  const pp = platform.safeParse(p);
  const hh = handle.safeParse(h);
  if (!pp.success) return { status: "error", message: "Unknown site." };
  if (!hh.success) return { status: "error", fieldErrors: { handle: hh.error.issues[0]?.message ?? "Invalid username." } };
  return done(await saveHandle(await createClient(), viewer.userId, pp.data, hh.data));
}

export async function verifyHandleAction(p: string): Promise<FormState> {
  const viewer = await asStudent();
  const pp = platform.safeParse(p);
  if (!pp.success) return { status: "error", message: "Unknown site." };
  return done(await verifyProfile(await createClient(), viewer.userId, pp.data));
}

export async function refreshHandleAction(p: string): Promise<FormState> {
  const viewer = await asStudent();
  const pp = platform.safeParse(p);
  if (!pp.success) return { status: "error", message: "Unknown site." };
  return done(await refreshProfile(await createClient(), viewer.userId, pp.data));
}

export async function removeHandleAction(p: string): Promise<FormState> {
  const viewer = await asStudent();
  const pp = platform.safeParse(p);
  if (!pp.success) return { status: "error", message: "Unknown site." };
  return done(await removeProfile(await createClient(), viewer.userId, pp.data));
}
