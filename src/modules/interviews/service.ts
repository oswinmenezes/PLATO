import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  transcriptSchema,
  type DeliveryMetrics,
  type TranscriptEntry,
  type VoiceAnalysis,
  type VoiceInterviewRequest,
} from "@/modules/ai/voice-interview-schema";
import type { SuggestionDraft } from "./suggestions";

type Client = SupabaseClient<any>;

export type InterviewTopic = { id: string; name: string };
export type EndedReason = "time_up" | "user_exit" | "connection_lost";

/** What is stored in interview_sessions.analysis. */
export type StoredAnalysis = { metrics: DeliveryMetrics; feedback: VoiceAnalysis | null };

export type InterviewSummary = {
  id: string;
  interviewType: string;
  role: string;
  company: string;
  context: string;
  durationMinutes: number;
  status: string;
  createdAt: string;
  overallScore: number | null;
};

export type SuggestionView = {
  id: string;
  title: string;
  reason: string;
  topicId: string | null;
  minutes: number;
  status: string;
};

export type SessionDetail = InterviewSummary & {
  startedAt: string | null;
  completedAt: string | null;
  endedReason: EndedReason | null;
  transcript: TranscriptEntry[];
  analysis: StoredAnalysis | null;
  suggestions: SuggestionView[];
};

export async function listInterviewTopics(supabase: Client): Promise<InterviewTopic[]> {
  const { data } = await supabase.from("topics").select("id, name").order("name");
  return (data ?? []).map((t) => ({ id: t.id, name: t.name }));
}

const SUMMARY_COLUMNS =
  "id, interview_type, role, company, context, duration_minutes, status, created_at, overall_score" as const;

type SummaryRow = {
  id: string;
  interview_type: string;
  role: string;
  company: string;
  context: string;
  duration_minutes: number | null;
  status: string;
  created_at: string;
  overall_score: number | null;
};

function toSummary(row: SummaryRow): InterviewSummary {
  return {
    id: row.id,
    interviewType: row.interview_type,
    role: row.role,
    company: row.company,
    context: row.context,
    durationMinutes: row.duration_minutes ?? 0,
    status: row.status,
    createdAt: row.created_at,
    overallScore: row.overall_score,
  };
}

/** Voice sessions only: the text interview was retired on 2026-12-08. */
export async function listInterviewSessions(supabase: Client, userId: string): Promise<InterviewSummary[]> {
  const { data } = await supabase
    .from("interview_sessions")
    .select(SUMMARY_COLUMNS)
    .eq("student_id", userId)
    .eq("mode", "voice")
    .order("created_at", { ascending: false })
    .limit(100);
  return (data ?? []).map(toSummary);
}

export async function createVoiceInterviewSession(
  supabase: Client,
  userId: string,
  input: VoiceInterviewRequest,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("interview_sessions")
    .insert({
      student_id: userId,
      mode: "voice",
      interview_type: input.interviewType,
      role: input.role,
      company: input.company,
      context: input.context,
      duration_minutes: input.durationMinutes,
    })
    .select("id")
    .single();
  return error || !data ? null : data.id;
}

function parseStoredAnalysis(value: Json | null): StoredAnalysis | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as { metrics?: unknown; feedback?: unknown };
  if (!row.metrics || typeof row.metrics !== "object") return null;
  return {
    metrics: row.metrics as DeliveryMetrics,
    feedback: row.feedback && typeof row.feedback === "object" ? (row.feedback as VoiceAnalysis) : null,
  };
}

export async function getInterviewSession(
  supabase: Client,
  userId: string,
  sessionId: string,
): Promise<SessionDetail | null> {
  const { data: session } = await supabase
    .from("interview_sessions")
    .select(`${SUMMARY_COLUMNS}, started_at, completed_at, ended_reason, transcript, analysis`)
    .eq("id", sessionId)
    .eq("student_id", userId)
    .eq("mode", "voice")
    .maybeSingle();
  if (!session) return null;

  const { data: suggestions } = await supabase
    .from("interview_suggestions")
    .select("id, title, reason, topic_id, minutes, status")
    .eq("session_id", sessionId)
    .order("created_at");

  const transcript = transcriptSchema.safeParse(session.transcript);
  return {
    ...toSummary(session),
    startedAt: session.started_at,
    completedAt: session.completed_at,
    endedReason: session.ended_reason as EndedReason | null,
    transcript: transcript.success ? transcript.data : [],
    analysis: parseStoredAnalysis(session.analysis),
    suggestions: (suggestions ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      reason: s.reason,
      topicId: s.topic_id,
      minutes: s.minutes,
      status: s.status,
    })),
  };
}

/** Stamps the server-side start (once) and enforces expiry and the daily limit. */
export async function startVoiceInterview(
  supabase: Client,
  sessionId: string,
): Promise<{ ok: true; startedAt: string } | { ok: false; message: string; limitReached?: true }> {
  const { data, error } = await supabase.rpc("start_voice_interview", { p_session_id: sessionId });
  if (error || !data) {
    const text = error?.message ?? "";
    if (text.includes("daily voice interview limit")) {
      return {
        ok: false,
        limitReached: true,
        message: "You’ve started 5 interviews in the past 24 hours. Reset the limit for 5 more attempts. Your interview history won’t change.",
      };
    }
    if (text.includes("expired")) return { ok: false, message: "This interview's time has run out." };
    if (text.includes("finished")) return { ok: false, message: "This interview has already finished." };
    return { ok: false, message: "Could not open the interview. Please try again." };
  }
  return { ok: true, startedAt: String((data as { started_at?: string }).started_at) };
}

/** Periodic checkpoint so a closed tab still leaves a transcript to analyse. */
export async function saveTranscriptCheckpoint(
  supabase: Client,
  userId: string,
  sessionId: string,
  transcript: TranscriptEntry[],
): Promise<boolean> {
  const { error } = await supabase
    .from("interview_sessions")
    .update({ transcript: transcript as unknown as Json })
    .eq("id", sessionId)
    .eq("student_id", userId)
    .eq("status", "in_progress");
  return !error;
}

export type Completion = { xpAwarded: number; xpTotal: number; overallScore: number | null };

/**
 * Stores the analysis and closes the session. Runs with the service role
 * because scores must not be writable from the browser; the caller has
 * already checked that the signed-in student owns the session.
 */
export async function completeVoiceInterview(input: {
  userId: string;
  sessionId: string;
  transcript: TranscriptEntry[];
  analysis: StoredAnalysis;
  overallScore: number | null;
  endedReason: EndedReason;
  suggestions: SuggestionDraft[];
}): Promise<{ ok: true; result: Completion } | { ok: false; message: string }> {
  const admin = createAdminClient() as any;
  const { data, error } = await admin.rpc("complete_voice_interview", {
    p_student_id: input.userId,
    p_session_id: input.sessionId,
    p_transcript: input.transcript as unknown as Json,
    p_analysis: input.analysis as unknown as Json,
    // Generated types mark every SQL argument as non-null; the function accepts null.
    p_score: input.overallScore as number,
    p_ended_reason: input.endedReason,
  });
  if (error || !data) return { ok: false, message: "Could not save your interview. Please try again." };

  if (input.suggestions.length > 0) {
    const { count } = await admin
      .from("interview_suggestions")
      .select("id", { count: "exact", head: true })
      .eq("session_id", input.sessionId);
    if (!count) {
      await admin.from("interview_suggestions").insert(
        input.suggestions.map((draft) => ({
          session_id: input.sessionId,
          student_id: input.userId,
          title: draft.title,
          reason: draft.reason,
          topic_id: draft.topicId,
          minutes: draft.minutes,
        })),
      );
    }
  }

  const row = data as { xp_awarded?: number; xp_total?: number; overall_score?: number | null };
  return {
    ok: true,
    result: {
      xpAwarded: Number(row.xp_awarded ?? 0),
      xpTotal: Number(row.xp_total ?? 0),
      overallScore: row.overall_score ?? null,
    },
  };
}

export async function setSuggestionStatus(
  supabase: Client,
  userId: string,
  suggestionId: string,
  status: "accepted" | "dismissed" | "done",
  today: string,
): Promise<boolean> {
  const { error } = await supabase
    .from("interview_suggestions")
    .update({ status, for_day: status === "dismissed" ? null : today })
    .eq("id", suggestionId)
    .eq("student_id", userId)
    .in("status", ["suggested", "accepted", "done"]);
  return !error;
}

export type TodaysSuggestion = { id: string; title: string; reason: string; minutes: number; done: boolean };

export async function getTodaysSuggestions(
  supabase: Client,
  userId: string,
  today: string,
): Promise<TodaysSuggestion[]> {
  const { data } = await supabase
    .from("interview_suggestions")
    .select("id, title, reason, minutes, status")
    .eq("student_id", userId)
    .eq("for_day", today)
    .in("status", ["accepted", "done"])
    .order("created_at", { ascending: false })
    .limit(4);
  return (data ?? []).map((s) => ({
    id: s.id,
    title: s.title,
    reason: s.reason,
    minutes: s.minutes,
    done: s.status === "done",
  }));
}
