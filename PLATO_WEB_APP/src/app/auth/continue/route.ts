import { NextResponse, type NextRequest } from "next/server";
import { homeFor } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/modules/identity/service";

/** Sends the signed-in viewer wherever they belong right now. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const viewer = await getViewer(supabase);
  return NextResponse.redirect(new URL(homeFor(viewer), request.nextUrl.origin));
}
