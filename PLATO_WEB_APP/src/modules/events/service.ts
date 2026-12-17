import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { zonedLocalToUtc } from "@/lib/time";
import type { EventFormInput, ResultRow } from "./schemas";

type Client = SupabaseClient;
type EventRow = Database["public"]["Tables"]["events"]["Row"];

export type Result = { ok: true; message?: string } | { ok: false; message: string };

export type EventSummary = Pick<
  EventRow,
  | "id" | "title" | "description" | "kind" | "owner_type" | "mode" | "location" | "join_url"
  | "starts_at" | "ends_at" | "registration_closes_at" | "capacity" | "registered_count"
  | "status" | "results_published_at"
>;

export type StudentEvent = EventSummary & {
  stay_minutes: number;
  registered: boolean;
  result: { rank: number | null; score: number | null; remarks: string | null } | null;
};

const COLUMNS =
  "id, title, description, kind, owner_type, mode, location, join_url, starts_at, ends_at, registration_closes_at, capacity, registered_count, status, results_published_at";

/** Keep results, descriptions and meeting links on the event pages. */
export async function listCalendarEvents(supabase: Client, userId: string, upcomingOnly = false) {
  const calendar = supabase.from("events")
    .select("id, title, status, mode, kind, owner_type, location, starts_at, ends_at, registration_closes_at")
    .order("starts_at").limit(300);
  if (upcomingOnly) calendar.gte("ends_at", new Date().toISOString());
  const [events, regs] = await Promise.all([
    calendar,
    supabase.from("event_registrations").select("event_id").eq("student_id", userId).eq("status", "registered"),
  ]);
  const registered = new Set((regs.data ?? []).map(r => r.event_id));
  return (events.data ?? []).map(e => ({ ...e, registered: registered.has(e.id) }));
}

export type EventListing = Omit<StudentEvent, "stay_minutes" | "join_url" | "result" | "results_published_at">;

/** Page through all visible events in a stable order, including those beyond the API row cap. */
export async function listEventsForStudent(supabase: Client, userId: string): Promise<EventListing[]> {
  const listings: EventListing[] = [];
  const size = 250;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await supabase.from("events")
      .select("id, title, description, kind, owner_type, mode, location, starts_at, ends_at, registration_closes_at, capacity, registered_count, status, event_registrations(student_id)")
      .neq("status", "draft")
      .eq("event_registrations.student_id", userId)
      .eq("event_registrations.status", "registered")
      .order("starts_at").order("id")
      .range(offset, offset + size - 1);
    if (error) throw new Error("Could not load events.", { cause: error });
    for (const row of data ?? []) {
      const { event_registrations, ...event } = row;
      listings.push({ ...event, registered: event_registrations.length > 0 });
    }
    if (!data || data.length < size) return listings;
  }
}

export async function getEventForStudent(supabase: Client, userId: string, id: string): Promise<StudentEvent | null> {
  const [event, reg, result] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).maybeSingle(),
    supabase.from("event_registrations").select("status").eq("event_id", id).eq("student_id", userId).maybeSingle(),
    supabase.from("event_results").select("rank, score, remarks").eq("event_id", id).eq("student_id", userId).maybeSingle(),
  ]);
  if (!event.data) return null;
  return {
    ...event.data,
    stay_minutes: event.data.stay_minutes ?? 0,
    registered: reg.data?.status === "registered",
    result: result.data
      ? { rank: result.data.rank, score: result.data.score === null ? null : Number(result.data.score), remarks: result.data.remarks }
      : null,
  };
}

export async function registerForEvent(supabase: Client, id: string): Promise<Result> {
  const { data, error } = await supabase.rpc("register_for_event", { p_event_id: id });
  if (error || !data) return { ok: false, message: "Something went wrong. Please try again." };
  const r = data as { ok: boolean; message: string };
  return r.ok ? { ok: true, message: r.message } : { ok: false, message: r.message };
}

export async function cancelRegistration(supabase: Client, id: string): Promise<Result> {
  const { data, error } = await supabase.rpc("cancel_event_registration", { p_event_id: id });
  if (error || !data) return { ok: false, message: "Something went wrong. Please try again." };
  const r = data as { ok: boolean; message: string };
  return r.ok ? { ok: true, message: r.message } : { ok: false, message: r.message };
}

// ---------------------------------------------------------------------------
// Managers (Plato admins now; colleges and companies from Phase 6)
// ---------------------------------------------------------------------------

export async function listManagedEvents(supabase: Client): Promise<EventSummary[]> {
  const { data } = await supabase.from("events").select(COLUMNS).order("starts_at", { ascending: false }).limit(300);
  return data ?? [];
}

export type Participant = {
  studentId: string;
  name: string | null;
  registeredAt: string;
  result: { rank: number | null; score: number | null; remarks: string | null } | null;
};

export async function getManagedEvent(
  supabase: Client,
  id: string,
): Promise<{ event: EventSummary; participants: Participant[] } | null> {
  const { data: event } = await supabase.from("events").select(COLUMNS).eq("id", id).maybeSingle();
  if (!event) return null;
  const [regs, results] = await Promise.all([
    supabase
      .from("event_registrations")
      .select("student_id, registered_at")
      .eq("event_id", id)
      .eq("status", "registered")
      .order("registered_at"),
    supabase.from("event_results").select("student_id, rank, score, remarks").eq("event_id", id),
  ]);
  const ids = (regs.data ?? []).map((r) => r.student_id);
  const { data: names } = ids.length
    ? await supabase.from("profiles").select("id, display_name").in("id", ids)
    : { data: [] as { id: string; display_name: string | null }[] };
  const nameBy = new Map((names ?? []).map((n) => [n.id, n.display_name]));
  const resultBy = new Map((results.data ?? []).map((r) => [r.student_id, r]));
  return {
    event,
    participants: (regs.data ?? []).map((r) => {
      const res = resultBy.get(r.student_id);
      return {
        studentId: r.student_id,
        name: nameBy.get(r.student_id) ?? null,
        registeredAt: r.registered_at,
        result: res ? { rank: res.rank, score: res.score === null ? null : Number(res.score), remarks: res.remarks } : null,
      };
    }),
  };
}

function toColumns(input: EventFormInput, tz: string) {
  return {
    ...(input.kind === "mcq_contest" && {
      stay_minutes: input.submission === "end" ? -1 : input.submission === "minimum" ? input.minutes! : 0,
    }),
    title: input.title,
    description: input.description,
    kind: input.kind,
    mode: input.mode,
    location: input.location ?? null,
    join_url: input.joinUrl ?? null,
    starts_at: zonedLocalToUtc(input.startsAt, tz)!,
    ends_at: zonedLocalToUtc(input.endsAt, tz)!,
    registration_closes_at: zonedLocalToUtc(input.registrationClosesAt, tz)!,
    capacity: input.capacity ?? null,
  };
}

/** Platform events (Plato admins). */
export async function createPlatformEvent(
  supabase: Client,
  input: EventFormInput,
  tz: string,
): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { data, error } = await supabase
    .from("events")
    .insert({ ...toColumns(input, tz), owner_type: "platform", status: input.intent === "publish" ? "published" : "draft" })
    .select("id")
    .single();
  if (error || !data) return { ok: false, message: "Could not create the event." };
  return { ok: true, id: data.id };
}

/** Save the assessment and its answer key together under the organizer's RLS policies. */
export async function createOrgEvent(
  supabase: Client,
  ownerId: string,
  input: EventFormInput,
  tz: string,
  owner: "org" | "company",
  questions: EventQuestion[],
): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const details = {
    ...toColumns(input, tz),
    owner_type: owner,
    owner_id: ownerId,
    status: input.intent === "publish" ? "published" : "draft",
  };
  const assessment = input.kind === "mcq_contest";
  const {data, error} = assessment
    ? await supabase.rpc("create_assessment_event", {details, questions})
    : await supabase.from("events").insert(details).select("id").single();

  if (error || !data) {
    if (error?.code === "42501")
      return {ok:false, message:"Only approved staff can create events for this account."};
    if (assessment && ["PGRST202","PGRST204","PGRST205","42703","42P01"].includes(error?.code ?? ""))
      return {ok:false, message:"Assessment setup is incomplete. Ask the platform administrator to apply the event questions and desktop assessment migrations."};
    if (error?.code === "23514" || error?.code === "22023")
      return {ok:false, message:"Check the event times, submission limit and correct answers."};
    console.error("Event creation failed", error?.code);
    return {ok:false, message:"Could not save the event. Check the connection and try again."};
  }
  return { ok: true, id: assessment ? data : data.id };
}

export type EventQuestion = {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
};

export async function replaceEventQuestions(
  supabase: Client,
  eventId: string,
  questions: EventQuestion[],
): Promise<Result> {
  // Replace-all keeps order simple for the form.
  const { error: delErr } = await supabase.from("event_questions").delete().eq("event_id", eventId);
  if (delErr) return { ok: false, message: "Could not save questions." };
  if (questions.length === 0) return { ok: true };
  const rows = questions.map((q, i) => ({
    event_id: eventId,
    position: i,
    prompt: q.prompt,
    options: q.options,
    correct_index: q.correctIndex,
    explanation: q.explanation ?? "",
  }));
  const { error } = await supabase.from("event_questions").insert(rows);
  if (error) return { ok: false, message: "Could not save questions." };
  return { ok: true };
}

export async function listEventQuestions(supabase: Client, eventId: string): Promise<(EventQuestion & { id: string })[]> {
  const { data } = await supabase.from("event_questions")
    .select("id, prompt, options, correct_index, explanation, position")
    .eq("event_id", eventId)
    .order("position", { ascending: true });
  return (data ?? []).map((q) => ({
    id: q.id as string,
    prompt: q.prompt as string,
    options: (q.options as string[]) ?? [],
    correctIndex: Number(q.correct_index),
    explanation: (q.explanation as string) ?? "",
  }));
}

export async function updateEvent(supabase: Client, id: string, input: EventFormInput, tz: string): Promise<Result> {
  const patch: Database["public"]["Tables"]["events"]["Update"] = toColumns(input, tz);
  if (input.intent === "publish") patch.status = "published";
  const { data, error } = await supabase.from("events").update(patch).eq("id", id).neq("status", "cancelled").select("id");
  if (error || !data?.length) return { ok: false, message: "Could not save the event." };
  return { ok: true, message: input.intent === "publish" ? "Saved and published." : "Saved." };
}

export async function cancelEvent(supabase: Client, id: string): Promise<Result> {
  const { data, error } = await supabase.from("events").update({ status: "cancelled" }).eq("id", id).select("id");
  if (error || !data?.length) return { ok: false, message: "Could not cancel the event." };
  return { ok: true, message: "Event cancelled." };
}

/** Upserts results for registered participants; blank rows are removed. */
export async function saveResults(supabase: Client, eventId: string, rows: ResultRow[]): Promise<Result> {
  const filled = rows.filter((r) => r.rank !== undefined || r.score !== undefined || r.remarks !== undefined);
  const empty = rows.filter((r) => !filled.includes(r)).map((r) => r.studentId);
  if (filled.length) {
    const { error } = await supabase.from("event_results").upsert(
      filled.map((r) => ({
        event_id: eventId,
        student_id: r.studentId,
        rank: r.rank ?? null,
        score: r.score ?? null,
        remarks: r.remarks ?? null,
      })),
      { onConflict: "event_id,student_id" },
    );
    if (error) return { ok: false, message: "Could not save results." };
  }
  if (empty.length) {
    await supabase.from("event_results").delete().eq("event_id", eventId).in("student_id", empty);
  }
  return { ok: true, message: "Results saved." };
}

export async function publishResults(supabase: Client, eventId: string): Promise<Result> {
  const { error } = await supabase
    .from("events")
    .update({ results_published_at: new Date().toISOString() })
    .eq("id", eventId).select("id").single();
  if (error) {
    return {
      ok: false,
      message: error.message.includes("after the event ends")
        ? "Results can be published only after the event ends."
        : "Could not publish results.",
    };
  }
  return { ok: true, message: "Results published. Participants can now see them." };
}
