import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";

export const secret = () => randomBytes(24).toString("hex");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export async function desktopExam(op: "issue" | "redeem" | "start" | "save" | "submit", token: string, payload: Json) {
  const { data, error } = await createAdminClient().rpc("desktop_exam", { op, credential: digest(token), payload });
  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    return { error: "Assessment service unavailable. Please try again." };
  }
  return data;
}

export async function listDesktopExams(db: SupabaseClient<Database>, student: string) {
  // Use student visibility for events. Read only the student's result IDs so
  // attendance is available before scores are released.
  const exams = [];
  const admin = createAdminClient();
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await db.from("events")
      .select("id,title,starts_at,ends_at,registration_closes_at,results_published_at,event_registrations(student_id)")
      .eq("kind", "mcq_contest").eq("status", "published")
      .eq("event_registrations.student_id", student).eq("event_registrations.status", "registered")
      .order("starts_at").order("id").range(offset, offset + 99);
    if (error) throw new Error("Could not load exams.", { cause: error });
    if (!data.length) break;
    const results = await admin.from("event_results").select("event_id")
      .eq("student_id", student).in("event_id", data.map(e => e.id));
    if (results.error) throw new Error("Could not load attendance.", { cause: results.error });
    const attended = new Set(results.data.map(r => r.event_id));
    for (const e of data) {
      if (!attended.has(e.id) && (e.results_published_at || Date.parse(e.ends_at) <= Date.now())) continue;
      exams.push({
        id: e.id, title: e.title, opens: e.starts_at, ends: e.ends_at,
        registerBy: e.registration_closes_at, registered: e.event_registrations.length > 0,
        attended: attended.has(e.id),
      });
    }
    if (data.length < 100) break;
  }
  return exams;
}
