import { z } from "zod";
import { decideAccess } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { signInWithPassword } from "@/modules/identity/auth";
import { signInSchema } from "@/modules/identity/schemas";
import { getViewer } from "@/modules/identity/service";
import { desktopExam, listDesktopExams, secret } from "@/modules/events/desktop";
import { getEventForStudent, registerForEvent } from "@/modules/events/service";

const request = z.discriminatedUnion("op", [
  signInSchema.extend({ op: z.literal("login") }),
  z.object({ op: z.literal("logout") }),
  z.object({ op: z.literal("list") }),
  z.object({ op: z.literal("register"), id: z.guid() }),
  z.object({ op: z.literal("launch"), id: z.guid() }),
]);

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: Request) {
  // Only the desktop main process calls this endpoint. Reject browser form posts.
  if (req.headers.get("x-plato-client") !== "desktop") return reply({ error: "Forbidden" }, 403);
  const parsed = request.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply({ error: "Check your details and try again." }, 400);
  const input = parsed.data;
  const db = await createClient();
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
  if (input.op === "login") {
    return reply({ id: student, name: viewer.displayName || viewer.email || "Student", timezone: viewer.timezone });
  }
  if (input.op === "launch" || input.op === "register") {
    const event = await getEventForStudent(db, student, input.id);
    if (!event || event.kind !== "mcq_contest" || event.status !== "published")
      return reply({ error: "This exam is unavailable." }, 409);
    if (input.op === "register") {
      const result = await registerForEvent(db, input.id);
      return result.ok ? reply({ ok: true }) : reply({ error: result.message }, 409);
    }
    if (!event.registered) return reply({ error: "Register for this exam first." }, 409);
    const ticket = secret();
    const result = await desktopExam("issue", ticket, { student, event: input.id });
    return result.error ? reply({ error: result.error }, 409) : reply({ ticket });
  }

  try {
    return reply({ exams: await listDesktopExams(db, student), now: Date.now() });
  } catch {
    return reply({ error: "Could not update exams. Please refresh." }, 503);
  }
}
