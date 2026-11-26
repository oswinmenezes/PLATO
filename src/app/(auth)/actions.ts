"use server";

import { redirect } from "next/navigation";
import { homeFor } from "@/lib/auth/access";
import { AUTH_ROUTES } from "@/lib/auth/routes";
import { publicEnv } from "@/lib/env";
import { echoValues, type FormState } from "@/lib/forms";
import { fieldErrors } from "@/lib/schemas/request";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/modules/identity/service";
import {
  confirmAccountType,
  signInWithPassword,
  signOut,
  signUpWithPassword,
  startGoogleSignIn,
} from "@/modules/identity/auth";
import { chooseRoleSchema, safeNextPath, signInSchema, signUpSchema } from "@/modules/identity/schemas";

/** Where the now signed-in user belongs (avoids a hop through /auth/continue). */
async function destination(supabase: Awaited<ReturnType<typeof createClient>>) {
  return homeFor(await getViewer(supabase));
}

function callbackUrl(next?: string | null) {
  const url = new URL("/auth/callback", publicEnv.NEXT_PUBLIC_SITE_URL);
  url.searchParams.set("next", safeNextPath(next) ?? AUTH_ROUTES.continue);
  return url.toString();
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = echoValues(formData, ["password"]);
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrors(parsed.error), values };
  }

  const supabase = await createClient();
  const result = await signUpWithPassword(supabase, parsed.data, callbackUrl());
  if (!result.ok) return { status: "error", message: result.message, values };

  if (result.needsEmailConfirmation) {
    return {
      status: "success",
      message: `We sent a confirmation link to ${parsed.data.email}. Open it on this device to finish signing up.`,
    };
  }
  redirect(await destination(supabase));
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = echoValues(formData, ["password"]);
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrors(parsed.error), values };
  }

  const supabase = await createClient();
  const result = await signInWithPassword(supabase, parsed.data);
  if (!result.ok) return { status: "error", message: result.message, values };

  redirect(safeNextPath(formData.get("next")) ?? (await destination(supabase)));
}

export async function googleSignInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const result = await startGoogleSignIn(supabase, callbackUrl(formData.get("next") as string | null));
  if (!result.ok) return { status: "error", message: result.message };
  redirect(result.url);
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await signOut(supabase);
  redirect(AUTH_ROUTES.login);
}

export async function chooseRoleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = chooseRoleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect(AUTH_ROUTES.login);

  const result = await confirmAccountType(supabase, parsed.data.accountType);
  if (!result.ok) return { status: "error", message: result.message };
  redirect(await destination(supabase));
}
