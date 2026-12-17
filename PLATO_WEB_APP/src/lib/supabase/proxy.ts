import { AUTH_ROUTES } from "@/lib/auth/routes";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Refreshes the Supabase session cookie on every matched request.
 * Layouts and pages still check roles and onboarding, and
 * the database enforces RLS.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // Do not run code between createServerClient and getClaims():
  // getClaims() validates the JWT and triggers the refresh if needed.
  const { data, error } = await supabase.auth.getClaims();

  // Redirect signed-out reads before Next starts streaming a protected layout.
  // Server actions still run their own guards. An auth outage is not a logout.
  const { pathname } = request.nextUrl;
  if (
    (request.method === "GET" || request.method === "HEAD") &&
    (pathname === "/student" || pathname.startsWith("/student/")) &&
    !data?.claims?.sub &&
    !isAuthRetryableFetchError(error)
  ) {
    const login = NextResponse.redirect(new URL(AUTH_ROUTES.login, request.url));
    response.cookies.getAll().forEach((cookie) => login.cookies.set(cookie));
    login.headers.set("Cache-Control", "private, no-store");
    return login;
  }

  return response;
}
