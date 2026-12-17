import type { TranscriptEntry, TurnMetrics } from "@/modules/ai/voice-interview-schema";

/**
 * Client-safe helpers for a live voice interview. No audio APIs here, so the
 * logic is testable: the browser feeds in transcription text and per-chunk
 * loudness, these classes keep the transcript and delivery measurements.
 */

const ENTRY_LIMIT = 4000;
const LATE_INPUT_MS = 3000;

/** Groups streamed transcription chunks into speaker turns. */
export class TranscriptBuilder {
  private entries: { role: TranscriptEntry["role"]; text: string; atMs: number }[] = [];
  private interviewerOpen = false;

  constructor(initial: TranscriptEntry[] = []) {
    this.entries = initial.map((entry) => ({ ...entry }));
  }

  addInterviewer(text: string, atMs: number) {
    const last = this.entries.at(-1);
    if (this.interviewerOpen && last?.role === "interviewer") {
      last.text += text;
    } else {
      this.entries.push({ role: "interviewer", text, atMs });
      this.interviewerOpen = true;
    }
  }

  addCandidate(text: string, atMs: number) {
    const last = this.entries.at(-1);
    const previous = this.entries.at(-2);
    if (last?.role === "candidate") {
      last.text += text;
    } else if (
      // Recognition of the answer can arrive just after the interviewer starts replying.
      this.interviewerOpen &&
      last?.role === "interviewer" &&
      previous?.role === "candidate" &&
      atMs - last.atMs < LATE_INPUT_MS
    ) {
      previous.text += text;
    } else {
      this.entries.push({ role: "candidate", text, atMs });
      this.interviewerOpen = false;
    }
  }

  /** The interviewer finished (or was interrupted); the next interviewer text is a new turn. */
  endInterviewerTurn() {
    this.interviewerOpen = false;
  }

  /** Use the same speech recognition text for live captions, checkpoints and scoring. */
  snapshot(): TranscriptEntry[] {
    return this.entries
      .map((entry) => ({
        role: entry.role,
        text: entry.text.replace(/\s+/g, " ").trim().slice(0, ENTRY_LIMIT),
        atMs: Math.max(0, Math.round(entry.atMs)),
      }))
      .filter((entry) => entry.text.length > 0)
      .slice(-400);
  }
}

const CHUNK_MS = 100;
const LONG_PAUSE_MS = 2000;

export const ANSWER_GRACE_SECONDS = 4;

/** Start on the first unmuted listening frame after the question finishes.
 * A backlog of microphone packets must never fast-forward the deadline. */
export class AnswerWarning {
  private state: "idle" | "waiting" | "warning" | "warned" = "idle";
  private listeningSince: number | null = null;

  questionFinished() {
    this.state = this.state === "warning" ? "warned" : "waiting";
    this.listeningSince = null;
  }

  reset() {
    this.state = "idle";
    this.listeningSince = null;
  }

  pause() {
    this.listeningSince = null;
  }

  onChunk(voiced: boolean, nowMs: number): "warn" | "skip" | null {
    if (voiced) this.reset();
    if (this.state !== "waiting" && this.state !== "warned") return null;
    this.listeningSince ??= nowMs;
    const silentMs = nowMs - this.listeningSince;
    if (this.state === "warned") {
      if (silentMs < 8_000) return null;
      this.reset();
      return "skip";
    }
    if (silentMs < ANSWER_GRACE_SECONDS * 1000) return null;
    this.state = "warning";
    return "warn";
  }
}

/** Measures each spoken answer from 100 ms microphone loudness readings. */
export class DeliveryTracker {
  readonly turns: TurnMetrics[] = [];
  private noiseFloor = 0.01;
  private aiEndedAt: number | null = null;
  private current: {
    speakingMs: number;
    pauseMs: number;
    longPauses: number;
    latencyMs: number | null;
    silentRun: number;
    levels: number[];
  } | null = null;

  /** One 100 ms chunk. Chunks while the interviewer is speaking are ignored. */
  onChunk(rms: number, nowMs: number, interviewerSpeaking: boolean) {
    if (interviewerSpeaking) return false;
    const voiced = rms > Math.max(0.012, this.noiseFloor * 2.5);
    if (!voiced) {
      this.noiseFloor = this.noiseFloor * 0.95 + Math.min(rms, 0.05) * 0.05;
      if (this.current) this.current.silentRun += CHUNK_MS;
      return false;
    }
    if (!this.current) {
      this.current = {
        speakingMs: 0,
        pauseMs: 0,
        longPauses: 0,
        latencyMs: this.aiEndedAt === null ? null : Math.max(0, Math.round(nowMs - this.aiEndedAt)),
        silentRun: 0,
        levels: [],
      };
    }
    const turn = this.current;
    if (turn.silentRun >= LONG_PAUSE_MS) turn.longPauses += 1;
    turn.pauseMs += turn.silentRun;
    turn.silentRun = 0;
    turn.speakingMs += CHUNK_MS;
    if (turn.levels.length < 6000) turn.levels.push(Math.min(1, rms));
    return true;
  }

  /** The interviewer started talking: the candidate's answer is over. */
  onInterviewerStart() {
    this.closeTurn();
    this.aiEndedAt = null;
  }

  /** The interviewer's audio finished playing: response latency is measured from here. */
  onInterviewerEnd(nowMs: number) {
    this.aiEndedAt = nowMs;
  }

  finish() {
    this.closeTurn();
  }

  private closeTurn() {
    const turn = this.current;
    this.current = null;
    if (!turn || turn.speakingMs < 500 || this.turns.length >= 200) return;
    const mean = turn.levels.reduce((a, b) => a + b, 0) / turn.levels.length;
    const variance = turn.levels.reduce((sum, level) => sum + (level - mean) ** 2, 0) / turn.levels.length;
    this.turns.push({
      speakingMs: turn.speakingMs,
      pauseMs: turn.pauseMs,
      longPauses: turn.longPauses,
      latencyMs: turn.latencyMs,
      loudnessMean: Math.round(mean * 1000) / 1000,
      loudnessVariation: mean > 0 ? Math.min(10, Math.round((Math.sqrt(variance) / mean) * 100) / 100) : 0,
    });
  }
}
