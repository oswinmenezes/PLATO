import { z } from "zod";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { decideAccess } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { signInWithPassword } from "@/modules/identity/auth";
import { signInSchema } from "@/modules/identity/schemas";
import { getViewer } from "@/modules/identity/service";
import { desktopExam, listDesktopExams, secret } from "@/modules/events/desktop";
import { getEventForStudent, registerForEvent } from "@/modules/events/service";

const request = z.discriminatedUnion("op", [
  signInSchema.extend({ op: z.literal("login") }),
  z.object({
    op: z.literal("oauth"),
    accessToken: z.string().min(1).max(4096),
    refreshToken: z.string().min(1).max(4096),
  }),
  z.object({ op: z.literal("logout") }),
  z.object({
    op: z.literal("list"),
    accessToken: z.string().min(1).max(4096).optional(),
    refreshToken: z.string().min(1).max(4096).optional(),
  }),
  z.object({ op: z.literal("register"), id: z.guid(), accessToken: z.string().optional(), refreshToken: z.string().optional() }),
  z.object({ op: z.literal("launch"), id: z.guid(), accessToken: z.string().optional(), refreshToken: z.string().optional() }),
]);

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function refreshedTokens(db: Awaited<ReturnType<typeof createClient>> | ReturnType<typeof createSupabaseClient>, authTokens: { accessToken: string; refreshToken: string } | null) {
  if (!authTokens) return {};
  const { data } = await db.auth.getSession();
  return data.session ? { accessToken: data.session.access_token, refreshToken: data.session.refresh_token } : {};
}

export async function POST(req: Request) {
  // Only the desktop main process calls this endpoint. Reject browser form posts.
  if (req.headers.get("x-plato-client") !== "desktop") return reply({ error: "Forbidden" }, 403);
  const parsed = request.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply({ error: "Check your details and try again." }, 400);
  const input = parsed.data;
  const authTokens = "accessToken" in input && input.accessToken && input.refreshToken
    ? { accessToken: input.accessToken, refreshToken: input.refreshToken }
    : null;
  const db = input.op === "oauth" || authTokens
    ? createSupabaseClient(publicEnv.NEXT_PUBLIC_SUPABASE_URL, publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : await createClient();
  if (input.op === "oauth" || authTokens) {
    const { error } = await db.auth.setSession({
      access_token: input.op === "oauth" ? input.accessToken : authTokens!.accessToken,
      refresh_token: input.op === "oauth" ? input.refreshToken : authTokens!.refreshToken,
    });
    if (error) return reply({ error: "Google sign-in expired. Please try again." }, 401);
  }
  if (input.op === "logout") {
    await db.auth.signOut({ scope: "local" });
    return reply({ ok: true });
  }
  if (input.op === "login") {
    const result = await signInWithPassword(db, { email: input.email, password: input.password });
    if (!result.ok) return reply({ error: result.message }, 401);
  }
  const viewer = await getViewer(db);
  if (!viewer || !decideAccess(viewer, { accountTypes: ["student"] }).allow) {
    if (input.op === "login") await db.auth.signOut({ scope: "local" });
    return reply({ error: "Sign in with a confirmed Plato student account." }, 401);
  }
  const student = viewer.userId;
  if (input.op === "login" || input.op === "oauth") {
    const result: Record<string, unknown> = {
      id: student, name: viewer.displayName || viewer.email || "Student", timezone: viewer.timezone,
    };
    if (input.op === "oauth") {
      const { data } = await db.auth.getSession();
      if (!data.session) return reply({ error: "Google sign-in expired. Please try again." }, 401);
      result.accessToken = data.session.access_token;
      result.refreshToken = data.session.refresh_token;
    }
    return reply(result);
  }
  if (input.op === "launch" || input.op === "register") {
    const event = await getEventForStudent(db, student, input.id);
    if (!event || event.kind !== "mcq_contest" || event.status !== "published")
      return reply({ error: "This exam is unavailable." }, 409);
    if (input.op === "register") {
      const result = await registerForEvent(db, input.id);
      if (!result.ok) return reply({ error: result.message }, 409);
      return reply({ ok: true, ...await refreshedTokens(db, authTokens) });
    }
    if (!event.registered) return reply({ error: "Register for this exam first." }, 409);
    const ticket = secret();
    const result = await desktopExam("issue", ticket, { student, event: input.id });
    return result.error ? reply({ error: result.error }, 409) : reply({ ticket });
  }

  try {
    const result: Record<string, unknown> = { exams: await listDesktopExams(db, student), now: Date.now() };
    if (authTokens) {
      const { data } = await db.auth.getSession();
      if (data.session) {
        result.accessToken = data.session.access_token;
        result.refreshToken = data.session.refresh_token;
      }
    }
    return reply(result);
  } catch {
    return reply({ error: "Could not update exams. Please refresh." }, 503);
  }
}
