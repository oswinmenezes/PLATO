"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { utcToZonedLocal } from "@/lib/time";
import {
  analyzeVoiceInterview,
  createLiveInterviewToken,
  LIVE_CLIENT_CONFIG,
  MIN_WORDS_FOR_ANALYSIS,
  overallScore,
  summarizeDelivery,
  transcriptSchema,
  turnMetricsListSchema,
  voiceInterviewRequestSchema,
  type DurationMinutes,
  type InterviewType,
} from "@/modules/ai";
import {
  completeVoiceInterview,
  createVoiceInterviewSession,
  getInterviewSession,
  listInterviewTopics,
  saveTranscriptCheckpoint,
  setSuggestionStatus,
  startVoiceInterview,
  suggestionsFromAnalysis,
  type Completion,
} from "@/modules/interviews";

const asStudent = () => assertAccess({ accountTypes: ["student"] });

const refreshInterviewPages = (sessionId?: string) => {
  revalidatePath("/student/interviews");
  if (sessionId) revalidatePath(`/student/interviews/${sessionId}`);
  revalidatePath("/student/my-learning");
  revalidatePath("/student");
};

/** Saves the interview setup. The live conversation starts on the session page. */
export async function createVoiceInterviewAction(
  input: unknown,
): Promise<{ ok: true; sessionId: string } | { ok: false; message: string }> {
  const viewer = await asStudent();
  const parsed = voiceInterviewRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check your interview setup and try again." };
  }
  const supabase = await createClient();
  const sessionId = await createVoiceInterviewSession(supabase, viewer.userId, parsed.data);
  if (!sessionId) return { ok: false, message: "Could not create the interview. Please try again." };
  refreshInterviewPages();
  return { ok: true, sessionId };
}

export async function resetVoiceInterviewLimitAction(): Promise<boolean> {
  await asStudent();
  const supabase = await createClient();
  const { error } = await supabase.rpc("reset_voice_interview_limit");
  return !error;
}

export type LiveConnection = {
  token: string;
  model: string;
  config: typeof LIVE_CLIENT_CONFIG;
  /** Computed on the server so the countdown does not depend on the device clock. */
  remainingMs: number;
};

/**
 * Issues a single-use Live API token for this student's session (first
 * connect, or a reconnect with a resumption handle). The Gemini key never
 * reaches the browser.
 */
export async function getLiveConnectionAction(input: {
  sessionId: string;
  resumeHandle?: string | null;
}): Promise<{ ok: true; connection: LiveConnection } | { ok: false; message: string; limitReached?: true }> {
  const viewer = await asStudent();
  const parsed = z
    .object({ sessionId: z.guid(), resumeHandle: z.string().min(1).max(2000).nullish() })
    .safeParse(input);
  if (!parsed.success) return { ok: false, message: "That interview link is not valid." };

  const supabase = await createClient();
  const session = await getInterviewSession(supabase, viewer.userId, parsed.data.sessionId);
  if (!session || session.status !== "in_progress") {
    return { ok: false, message: "This interview has already finished." };
  }
  const started = await startVoiceInterview(supabase, session.id);
  if (!started.ok) return started;

  const token = await createLiveInterviewToken({
    request: {
      interviewType: session.interviewType as InterviewType,
      role: session.role,
      company: session.company,
      context: session.context,
      durationMinutes: session.durationMinutes as DurationMinutes,
    },
    startedAt: started.startedAt,
    resumeHandle: parsed.data.resumeHandle ?? null,
  });
  if (!token.ok) return token;

  return {
    ok: true,
    connection: {
      token: token.data.token,
      model: token.data.model,
      config: LIVE_CLIENT_CONFIG,
      remainingMs: Math.max(
        0,
        new Date(started.startedAt).getTime() + session.durationMinutes * 60_000 - Date.now(),
      ),
    },
  };
}

// Open tabs from the previous release still call this action before showing
// captions. Return only the caller's own text, without a model or DB round trip.
// Current clients render the Live stream directly.
export async function englishTranscriptAction(sessionId: string, texts: string[]): Promise<string[]> {
  if (!z.guid().safeParse(sessionId).success) return [];
  const batch = z.array(z.string().max(4000)).max(12).safeParse(texts);
  return batch.success ? batch.data : [];
}

/** Transcript checkpoint while the interview runs. */
export async function saveTranscriptAction(input: { sessionId: string; transcript: unknown }): Promise<boolean> {
  const viewer = await asStudent();
  const sessionId = z.guid().safeParse(input.sessionId);
  const transcript = transcriptSchema.safeParse(input.transcript);
  if (!sessionId.success || !transcript.success) return false;
  const supabase = await createClient();
  return saveTranscriptCheckpoint(supabase, viewer.userId, sessionId.data, transcript.data);
}

/**
 * Ends the interview: measures delivery, asks the AI for scores and
 * suggestions, and stores everything once. Audio never reaches the server.
 */
export async function finishVoiceInterviewAction(input: {
  sessionId: string;
  transcript: unknown;
  turns: unknown;
  endedReason: "time_up" | "user_exit" | "connection_lost";
}): Promise<{ ok: true; result: Completion } | { ok: false; message: string }> {
  const viewer = await asStudent();
  const parsed = z
    .object({
      sessionId: z.guid(),
      transcript: transcriptSchema,
      turns: turnMetricsListSchema,
      endedReason: z.enum(["time_up", "user_exit", "connection_lost"]),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, message: "The interview recording was incomplete. Please try again." };

  const supabase = await createClient();
  const session = await getInterviewSession(supabase, viewer.userId, parsed.data.sessionId);
  if (!session) return { ok: false, message: "Interview not found." };
  if (session.status === "completed") {
    return { ok: true, result: { xpAwarded: 0, xpTotal: 0, overallScore: session.overallScore } };
  }
  if (!session.startedAt) return { ok: false, message: "This interview never started." };

  // Fall back to the last checkpoint if the browser lost its copy.
  const transcript = parsed.data.transcript.length > 0 ? parsed.data.transcript : session.transcript;
  const metrics = summarizeDelivery(transcript, parsed.data.turns);

  let feedback = null;
  let score: number | null = null;
  let suggestions: ReturnType<typeof suggestionsFromAnalysis> = [];
  if (metrics.words >= MIN_WORDS_FOR_ANALYSIS) {
    // Preserve the last answer even if scoring times out or the tab closes.
    const [, topics] = await Promise.all([
      saveTranscriptCheckpoint(supabase, viewer.userId, session.id, transcript),
      listInterviewTopics(supabase),
    ]);
    const analysed = await analyzeVoiceInterview({
      request: {
        interviewType: session.interviewType as InterviewType,
        role: session.role,
        company: session.company,
        context: session.context,
      },
      transcript,
      metrics,
      topics,
    });
    if (!analysed.ok) return { ok: false, message: analysed.message };
    feedback = analysed.data;
    score = overallScore(feedback.scores);
    suggestions = suggestionsFromAnalysis(feedback, metrics);
  }

  const completed = await completeVoiceInterview({
    userId: viewer.userId,
    sessionId: session.id,
    transcript,
    analysis: { metrics, feedback },
    overallScore: score,
    endedReason: parsed.data.endedReason,
    suggestions,
  });
  if (!completed.ok) return completed;

  refreshInterviewPages(session.id);
  return completed;
}

/** The student decides whether a post-interview suggestion becomes today's work. */
export async function setInterviewSuggestionAction(input: {
  suggestionId: string;
  status: "accepted" | "dismissed";
}): Promise<boolean> {
  const viewer = await asStudent();
  const parsed = z
    .object({ suggestionId: z.guid(), status: z.enum(["accepted", "dismissed"]) })
    .safeParse(input);
  if (!parsed.success) return false;

  const supabase = await createClient();
  const today = utcToZonedLocal(new Date().toISOString(), viewer.timezone).slice(0, 10);
  const ok = await setSuggestionStatus(supabase, viewer.userId, parsed.data.suggestionId, parsed.data.status, today);
  if (ok) refreshInterviewPages();
  return ok;
}
