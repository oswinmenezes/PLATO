import { NextResponse, type NextRequest } from "next/server";
import { AUTH_ROUTES } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/modules/identity/schemas";

/**
 * Landing point for Google OAuth and email-confirmation links (PKCE).
 * Exchanges the one-time code for a session cookie, then continues.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next")) ?? AUTH_ROUTES.continue;

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (searchParams.get("desktop") === "1") {
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          const target = new URL("plato-exam://oauth/callback");
          target.hash = new URLSearchParams({
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
          }).toString();
          return NextResponse.redirect(target);
        }
      }
      return NextResponse.redirect(new URL(next, origin));
    }
  }

  const login = new URL(AUTH_ROUTES.login, origin);
  login.searchParams.set("error", "link");
  return NextResponse.redirect(login);
}
