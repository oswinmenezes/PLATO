"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { echoValues, type FormState } from "@/lib/forms";
import { fieldErrors } from "@/lib/schemas/request";
import { createClient } from "@/lib/supabase/server";
import { eventFormSchema, resultsSchema } from "@/modules/events/schemas";
import {
  cancelEvent,
  createPlatformEvent,
  publishResults,
  saveResults,
  updateEvent,
} from "@/modules/events/service";

const asAdmin = () => assertAccess({ accountTypes: ["platform_admin"] });
// Database ids: any 8-4-4-4-12 hex id (z.guid), never trusted from the client.
const idSchema = z.guid();
const badId = { status: "error", message: "Event not found." } as const;

export async function createEventAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asAdmin();
  const values = echoValues(formData);
  const parsed = eventFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const r = await createPlatformEvent(supabase, parsed.data, viewer.timezone);
  if (!r.ok) return { status: "error", message: r.message, values };
  redirect(`/admin/events/${r.id}`);
}

export async function updateEventAction(eventId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await asAdmin();
  const parsedId = idSchema.safeParse(eventId);
  if (!parsedId.success) return badId;
  const id = parsedId.data;
  const values = echoValues(formData);
  const parsed = eventFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error), values };

  const supabase = await createClient();
  const r = await updateEvent(supabase, id, parsed.data, viewer.timezone);
  if (!r.ok) return { status: "error", message: r.message, values };
  refresh();
  return { status: "success", message: r.message };
}

export async function cancelEventAction(eventId: string): Promise<FormState> {
  await asAdmin();
  const id = idSchema.safeParse(eventId);
  if (!id.success) return badId;
  const supabase = await createClient();
  const r = await cancelEvent(supabase, id.data);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

export async function saveResultsAction(eventId: string, rows: unknown): Promise<FormState> {
  await asAdmin();
  const id = idSchema.safeParse(eventId);
  if (!id.success) return badId;
  const parsed = resultsSchema.safeParse(rows);
  if (!parsed.success) return { status: "error", message: "Ranks must be whole numbers from 1, scores must be numbers." };
  const supabase = await createClient();
  const r = await saveResults(supabase, id.data, parsed.data);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}

export async function publishResultsAction(eventId: string): Promise<FormState> {
  await asAdmin();
  const id = idSchema.safeParse(eventId);
  if (!id.success) return badId;
  const supabase = await createClient();
  const r = await publishResults(supabase, id.data);
  if (r.ok) refresh();
  return { status: r.ok ? "success" : "error", message: r.message };
}
