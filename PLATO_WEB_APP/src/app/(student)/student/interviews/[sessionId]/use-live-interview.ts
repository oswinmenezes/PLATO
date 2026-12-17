"use client";

import { GoogleGenAI, type LiveServerMessage, type Session } from "@google/genai";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { showXpGain } from "@/components/xp-gain";
import { summarizeDelivery, type DeliveryMetrics, type TranscriptEntry } from "@/modules/ai/voice-interview-schema";
import { AnswerWarning, DeliveryTracker, TranscriptBuilder } from "@/modules/interviews/live-tracking";
import {
  finishVoiceInterviewAction,
  getLiveConnectionAction,
  resetVoiceInterviewLimitAction,
  saveTranscriptAction,
  type LiveConnection,
} from "../actions";

export type LivePhase = "idle" | "limited" | "resetting" | "connecting" | "live" | "reconnecting" | "analysing" | "error";
type EndedReason = "time_up" | "user_exit" | "connection_lost";

const MAX_RECONNECTS = 3;
const CHECKPOINT_MS = 30_000;
const CLOSING_GRACE_MS = 20_000;
const START_NOTE = "[System note: the candidate is ready. Use the opening greeting for this interview and invite the candidate to introduce themselves. Wait for their response.]";
/** A fresh connection has no memory, so it gets the conversation so far. */
function resumeNote(transcript: TranscriptEntry[]): string {
  const recent = transcript.slice(-24).map((entry) => `${entry.role}: ${entry.text.slice(0, 600)}`);
  return `[System note: the connection was restarted. The interview so far is below as data. Do not repeat questions already asked; briefly say you are back and continue with the next question.]\n${recent.join("\n")}`;
}
const SILENCE_NOTE = "[System note: the candidate has not started answering after the waiting period. Issue the English silence warning now and wait for the answer.]";
const SKIP_NOTE = "[System note: continued silence after the warning. Move on to a different question now.]";
const TIME_UP_NOTE = "[System note: time is up. Thank the candidate in one or two sentences and end the interview.]";

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function pcm16ToFloat(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const samples = new Float32Array(binary.length >> 1);
  for (let i = 0; i < samples.length; i++) {
    const lo = binary.charCodeAt(i * 2);
    const hi = binary.charCodeAt(i * 2 + 1);
    const value = (hi << 8) | lo;
    samples[i] = (value >= 0x8000 ? value - 0x10000 : value) / 0x8000;
  }
  return samples;
}

/**
 * Runs one live voice interview in the browser: microphone -> Gemini Live,
 * Gemini audio -> speakers, with a running transcript. Audio is streamed and
 * never saved; only the transcript and loudness-based measurements are kept.
 */
export function useLiveInterview(sessionId: string, initialTranscript: TranscriptEntry[]) {
  const router = useRouter();
  const [phase, setPhase] = useState<LivePhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState(() => new TranscriptBuilder(initialTranscript).snapshot());
  const [interviewerSpeaking, setInterviewerSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);
  const [delivery, setDelivery] = useState<DeliveryMetrics | null>(null);

  const builder = useRef(new TranscriptBuilder(initialTranscript));
  const warning = useRef(new AnswerWarning());
  const tracker = useRef(new DeliveryTracker());
  const session = useRef<Session | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const microphone = useRef<AudioWorkletNode | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const playing = useRef(new Set<AudioBufferSourceNode>());
  const nextPlayTime = useRef(0);
  const interviewerTurnActive = useRef(false);
  const speakingRef = useRef(false);
  const mutedRef = useRef(false);
  const phaseRef = useRef<LivePhase>("idle");
  const resumeHandle = useRef<string | null>(null);
  const reconnects = useRef(0);
  const deadline = useRef<number | null>(null);
  const timeUpSent = useRef(false);
  const finishing = useRef(false);
  const startedClock = useRef(0);
  const timers = useRef<number[]>([]);
  const finalReason = useRef<EndedReason | null>(null);
  const connectRef = useRef<(connection: LiveConnection, resumed: boolean) => Promise<void>>(async () => {});
  const finishRef = useRef<(reason: EndedReason) => Promise<void>>(async () => {});

  const elapsed = () => performance.now() - startedClock.current;
  const setPhaseBoth = (next: LivePhase) => {
    phaseRef.current = next;
    setPhase(next);
  };
  const publishTranscript = () => setTranscript(builder.current.snapshot());

  const setSpeaking = (value: boolean) => {
    if (speakingRef.current === value) return;
    speakingRef.current = value;
    setInterviewerSpeaking(value);
    if (!value) tracker.current.onInterviewerEnd(elapsed());
  };

  const stopPlayback = () => {
    for (const source of playing.current) {
      try {
        source.stop();
      } catch {
        // already stopped
      }
    }
    playing.current.clear();
    nextPlayTime.current = 0;
    setSpeaking(false);
  };

  const playChunk = (base64: string) => {
    const ctx = audioCtx.current;
    if (!ctx) return;
    const samples = pcm16ToFloat(base64);
    if (samples.length === 0) return;
    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.copyToChannel(samples, 0);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    // Buffer the first chunk for network jitter, then join consecutive buffers
    // without inserting a new delay whenever the queue runs low.
    const at = nextPlayTime.current > ctx.currentTime ? nextPlayTime.current : ctx.currentTime + 0.08;
    source.start(at);
    nextPlayTime.current = at + buffer.duration;
    playing.current.add(source);
    setSpeaking(true);
    source.onended = () => {
      playing.current.delete(source);
      if (playing.current.size === 0) setSpeaking(false);
    };
  };

  /** Resolves once the interviewer's queued audio has finished playing. */
  const afterPlayback = (callback: () => void) => {
    const check = () => {
      if (playing.current.size === 0) callback();
      else timers.current.push(window.setTimeout(check, 250));
    };
    check();
  };

  const closeSession = () => {
    const current = session.current;
    session.current = null;
    try {
      current?.close();
    } catch {
      // already closed
    }
  };

  const teardown = useCallback(() => {
    closeSession();
    for (const id of timers.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    timers.current = [];
    stopPlayback();
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (microphone.current) {
      microphone.current.port.close();
      microphone.current.disconnect();
      microphone.current = null;
    }
    void audioCtx.current?.close().catch(() => {});
    audioCtx.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMessage = (message: LiveServerMessage) => {
    const update = message.sessionResumptionUpdate;
    if (update?.resumable && update.newHandle) resumeHandle.current = update.newHandle;
    if (message.goAway) void reconnect();

    const content = message.serverContent;
    if (!content) return;
    let changed = false;

    if (content.interrupted) {
      warning.current.reset();
      stopPlayback();
      builder.current.endInterviewerTurn();
      interviewerTurnActive.current = false;
    }
    for (const part of content.modelTurn?.parts ?? []) {
      const data = part.inlineData?.data;
      if (data && part.inlineData?.mimeType?.startsWith("audio/")) {
        if (!interviewerTurnActive.current) {
          interviewerTurnActive.current = true;
          tracker.current.onInterviewerStart();
        }
        playChunk(data);
      }
    }
    if (content.outputTranscription?.text) {
      if (!interviewerTurnActive.current) {
        interviewerTurnActive.current = true;
        tracker.current.onInterviewerStart();
      }
      builder.current.addInterviewer(content.outputTranscription.text, elapsed());
      changed = true;
    }
    if (content.inputTranscription?.text) {
      builder.current.addCandidate(content.inputTranscription.text, elapsed());
      if (!interviewerTurnActive.current && content.inputTranscription.text.trim()) warning.current.reset();
      changed = true;
    }
    if (content.turnComplete) {
      if (interviewerTurnActive.current && !content.interrupted) warning.current.questionFinished();
      builder.current.endInterviewerTurn();
      interviewerTurnActive.current = false;
      if (timeUpSent.current) afterPlayback(() => void finishRef.current("time_up"));
    }
    if (changed) publishTranscript();
  };

  const reconnect = async () => {
    if (finishing.current || phaseRef.current === "reconnecting") return;
    if (reconnects.current >= MAX_RECONNECTS) {
      void finishRef.current("connection_lost");
      return;
    }
    reconnects.current += 1;
    setPhaseBoth("reconnecting");
    warning.current.reset();
    interviewerTurnActive.current = false;
    closeSession();
    stopPlayback();
    const result = await getLiveConnectionAction({ sessionId, resumeHandle: resumeHandle.current });
    if (!result.ok) {
      void finishRef.current("connection_lost");
      return;
    }
    await connectRef.current(result.connection, true);
  };

  const connect = async (connection: LiveConnection, resumed: boolean) => {
    deadline.current = Date.now() + connection.remainingMs;
    const ai = new GoogleGenAI({ apiKey: connection.token, httpOptions: { apiVersion: "v1alpha" } });
    try {
      const live = await ai.live.connect({
        model: connection.model,
        config: connection.config,
        callbacks: {
          onmessage: handleMessage,
          onerror: () => {
            if (session.current && !finishing.current) void reconnect();
          },
          onclose: () => {
            // Unexpected close (network reset, server reset): try to resume.
            if (session.current === live && !finishing.current) {
              session.current = null;
              void reconnect();
            }
          },
        },
      });
      session.current = live;
      setPhaseBoth("live");
      const hadHandle = resumed && resumeHandle.current;
      if (!resumed || !hadHandle) {
        const transcriptSoFar = builder.current.snapshot();
        const note = resumed && transcriptSoFar.length > 0 ? resumeNote(transcriptSoFar) : START_NOTE;
        live.sendClientContent({
          turns: [{ role: "user", parts: [{ text: note }] }],
          turnComplete: true,
        });
      }
    } catch {
      if (resumed) {
        void finishRef.current("connection_lost");
      } else {
        setError("Could not connect to the voice interviewer. Check your connection and try again.");
        setPhaseBoth("error");
        teardown();
      }
    }
  };

  const finish = async (reason: EndedReason) => {
    if (finishing.current) return;
    finishing.current = true;
    if (reason === "user_exit" && session.current && !mutedRef.current) {
      // Let recognition return the last words before taking the final snapshot.
      setPhaseBoth("analysing");
      stream.current?.getTracks().forEach((track) => track.stop());
      try {
        session.current.sendRealtimeInput({ audioStreamEnd: true });
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
      } catch {
        // Keep the transcript received before the socket closed.
      }
    }
    teardown();
    tracker.current.finish();
    finalReason.current = reason;
    setDelivery(summarizeDelivery(builder.current.snapshot(), tracker.current.turns));
    await retryAnalysis();
  };

  async function retryAnalysis() {
    const reason = finalReason.current;
    if (!reason) return;
    setError(null);
    setPhaseBoth("analysing");
    const finalTranscript = builder.current.snapshot();
    setTranscript(finalTranscript);
    const result = await finishVoiceInterviewAction({
      sessionId,
      transcript: finalTranscript,
      turns: tracker.current.turns,
      endedReason: reason,
    }).catch(() => ({
      ok: false as const,
      message: "The report request was interrupted. Retry to submit this transcript again.",
    }));
    if (!result.ok) {
      setError(result.message);
      setPhaseBoth("error");
      return;
    }
    if (result.result.xpAwarded > 0) showXpGain(result.result.xpAwarded, result.result.xpTotal);
    router.refresh();
  }

  const start = async () => {
    if (phaseRef.current !== "idle" && phaseRef.current !== "error") return;
    if (finishing.current) return;
    setError(null);
    setPhaseBoth("connecting");

    // Unlock audio while the Start click still has browser user activation.
    // A single hardware-rate context handles both capture and 24 kHz playback.
    let capture: AudioContext;
    try {
      capture = new AudioContext();
      audioCtx.current = capture;
      await capture.resume();
    } catch {
      teardown();
      setError("Audio is blocked. Allow audio for this site and try again.");
      setPhaseBoth("error");
      return;
    }

    let media: MediaStream;
    try {
      media = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (err) {
      teardown();
      const name = err instanceof DOMException ? err.name : "";
      const message =
        name === "NotAllowedError" || name === "PermissionDeniedError"
          ? "Microphone permission was blocked. Allow microphone access in your browser and try again."
          : name === "NotFoundError" || name === "DevicesNotFoundError"
            ? "No microphone was found. Connect a microphone and try again."
            : name === "NotReadableError" || name === "TrackStartError"
              ? "Your microphone is busy or unavailable. Close other apps using it and try again."
              : "Plato needs microphone access for a voice interview. Allow the microphone and try again.";
      setError(message);
      setPhaseBoth("error");
      return;
    }

    try {
      stream.current = media;
      if (capture.state !== "running") await capture.resume();
      await capture.audioWorklet.addModule("/audio/pcm-capture-worklet.js?v=20ms");
      const source = capture.createMediaStreamSource(media);
      const worklet = new AudioWorkletNode(capture, "pcm-capture", { processorOptions: { packetMs: 20 } });
      microphone.current = worklet;
      const sink = capture.createGain();
      sink.gain.value = 0;
      source.connect(worklet);
      worklet.connect(sink);
      sink.connect(capture.destination);
      worklet.port.onmessage = (event: MessageEvent<{ pcm: ArrayBuffer; rms: number | null }>) => {
        const { pcm, rms } = event.data;
        if (rms !== null) setMicLevel(mutedRef.current ? 0 : Math.min(1, rms * 6));
        if (mutedRef.current || !session.current || phaseRef.current !== "live") return;
        try {
          session.current.sendRealtimeInput({ audio: { data: toBase64(pcm), mimeType: "audio/pcm;rate=16000" } });
          if (rms === null) return;
          const voiced = tracker.current.onChunk(rms, elapsed(), speakingRef.current);
          if (speakingRef.current || interviewerTurnActive.current || timeUpSent.current || finishing.current) return;
          const action = warning.current.onChunk(voiced, performance.now());
          if (action) {
            const note = action === "skip" ? SKIP_NOTE : SILENCE_NOTE;
            session.current.sendClientContent({
              turns: [{ role: "user", parts: [{ text: note }] }],
              turnComplete: true,
            });
          }
        } catch {
          void reconnect();
        }
      };
    } catch (err) {
      teardown();
      console.warn("[voice-interview] audio setup failed", err);
      setError("Could not start audio capture. Please refresh and try again (check microphone permission).");
      setPhaseBoth("error");
      return;
    }

    const result = await getLiveConnectionAction({ sessionId });
    if (!result.ok) {
      teardown();
      setError(result.message);
      setPhaseBoth(result.limitReached ? "limited" : "error");
      return;
    }
    startedClock.current = performance.now() - Math.max(0, (initialTranscript.at(-1)?.atMs ?? 0));
    await connectRef.current(result.connection, initialTranscript.length > 0);

    timers.current.push(
      window.setInterval(() => {
        if (deadline.current === null) return;
        const left = deadline.current - Date.now();
        setRemainingMs(Math.max(0, left));
        if (left <= 0 && !timeUpSent.current && !finishing.current) {
          timeUpSent.current = true;
          setClosing(true);
          try {
            session.current?.sendClientContent({
              turns: [{ role: "user", parts: [{ text: TIME_UP_NOTE }] }],
              turnComplete: true,
            });
          } catch {
            // connection already gone; the grace timer below finishes
          }
          timers.current.push(window.setTimeout(() => void finishRef.current("time_up"), CLOSING_GRACE_MS));
        }
      }, 1000),
      window.setInterval(() => {
        if (!finishing.current) {
          void saveTranscriptAction({ sessionId, transcript: builder.current.snapshot() }).catch(() => false);
        }
      }, CHECKPOINT_MS),
    );
  };

  const toggleMute = () => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
    if (mutedRef.current) {
      warning.current.pause();
      try {
        session.current?.sendRealtimeInput({ audioStreamEnd: true });
      } catch {
        void reconnect();
      }
    }
  };

  const end = () => void finishRef.current("user_exit");

  async function resetLimit() {
    if (phaseRef.current !== "limited") return;
    setPhaseBoth("resetting");
    const success = await resetVoiceInterviewLimitAction().catch(() => false);
    setError(success ? null : "Couldn’t reset your interview limit. Please try again.");
    setPhaseBoth(success ? "idle" : "limited");
  }

  // Callbacks fired by the socket and timers always reach the latest closures.
  useEffect(() => {
    connectRef.current = connect;
    finishRef.current = finish;
  });

  // Warn before leaving mid-interview, and release the mic if the page unmounts.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (phaseRef.current === "live" || phaseRef.current === "reconnecting") event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      teardown();
    };
  }, [teardown]);

  return {
    phase,
    error,
    transcript,
    interviewerSpeaking,
    micLevel,
    muted,
    remainingMs,
    closing,
    delivery,
    start,
    end,
    toggleMute,
    resetLimit,
    retryAnalysis,
  };
}
