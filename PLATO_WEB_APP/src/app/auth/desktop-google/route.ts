import { NextResponse } from "next/server";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const redirectTo = new URL("/auth/callback?desktop=1", publicEnv.NEXT_PUBLIC_SITE_URL).toString();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo },
  });
  if (error || !data.url) {
    return NextResponse.redirect(new URL("/login?error=google", publicEnv.NEXT_PUBLIC_SITE_URL));
  }
  return NextResponse.redirect(data.url);
}
