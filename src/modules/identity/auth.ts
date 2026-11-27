import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { SelfServiceAccountType, SignInInput, SignUpInput } from "./schemas";

type Client = SupabaseClient<Database>;

export type AuthResult =
  | { ok: true; needsEmailConfirmation?: boolean }
  | { ok: false; message: string };

/**
 * Email + password signup. The role travels in user metadata; the database
 * trigger accepts only self-service roles (never platform_admin).
 */
export async function signUpWithPassword(
  supabase: Client,
  input: SignUpInput,
  emailRedirectTo: string,
): Promise<AuthResult> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo,
      data: {
        account_type: input.accountType,
        display_name: input.displayName,
        timezone: input.timezone,
      },
    },
  });

  if (error) {
    if (error.code === "weak_password") {
      // Supabase Auth's own minimum (6 characters by default, set in the dashboard).
      return { ok: false, message: "That password is too short or too weak. Try a longer one." };
    }
    if (error.code === "over_email_send_rate_limit" || error.status === 429) {
      return { ok: false, message: "Too many attempts. Please wait a few minutes and try again." };
    }
    // Do not reveal whether an account exists.
    return { ok: false, message: "Could not create the account. Please check your details and try again." };
  }

  // With email confirmation on, Supabase returns no session (and, for an
  // existing email, a placeholder user), so both cases look the same.
  return { ok: true, needsEmailConfirmation: !data.session };
}

export async function signInWithPassword(
  supabase: Client,
  input: SignInInput,
): Promise<AuthResult> {
  const { error } = await supabase.auth.signInWithPassword(input);
  if (!error) return { ok: true };
  if (error.code === "email_not_confirmed") {
    return { ok: false, message: "Please confirm your email first. Check your inbox for the link." };
  }
  if (error.status === 429) {
    return { ok: false, message: "Too many attempts. Please wait a few minutes and try again." };
  }
  return { ok: false, message: "Email or password is incorrect." };
}

/** Starts Google OAuth. Returns the provider URL to redirect to. */
export async function startGoogleSignIn(
  supabase: Client,
  redirectTo: string,
): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo },
  });
  if (error || !data.url) {
    return { ok: false, message: "Google sign-in is not available right now." };
  }
  return { ok: true, url: data.url };
}

export async function signOut(supabase: Client): Promise<void> {
  await supabase.auth.signOut();
}

/** One-time role choice for OAuth signups (enforced in the database). */
export async function confirmAccountType(
  supabase: Client,
  accountType: SelfServiceAccountType,
): Promise<AuthResult> {
  const { error } = await supabase.rpc("confirm_account_type", { p_type: accountType });
  if (error) return { ok: false, message: "Your account type has already been chosen." };
  return { ok: true };
}
