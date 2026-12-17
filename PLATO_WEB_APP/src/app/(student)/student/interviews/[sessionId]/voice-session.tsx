"use client";

import {
  HeadphonesIcon,
  MicIcon,
  MicOffIcon,
  PhoneOffIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  Volume2Icon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "cn";
import { AiGeneratedBadge } from "@/components/status-badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ANSWER_GRACE_SECONDS } from "@/modules/interviews/live-tracking";
import { Spinner } from "@/components/ui/spinner";
import type { SessionDetail } from "@/modules/interviews/service";
import { ResetCountButton } from "../reset-count-button";
import { DeliveryCharts } from "./delivery-charts";
import { useLiveInterview } from "./use-live-interview";

function clock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function TranscriptLog({ entries, live }: { entries: SessionDetail["transcript"]; live: boolean }) {
  const log = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = log.current;
    if (live && list) list.scrollTop = list.scrollHeight;
  }, [entries, live]);

  if (entries.length === 0) {
    return (
      <p className="p-4 text-sm text-muted-foreground">
        The conversation appears here as it happens, so you can read anything you did not hear clearly.
      </p>
    );
  }
  return (
    <ol ref={log} translate="no" className={cn("flex flex-col gap-3 p-4", live && "h-[55vh] overflow-y-auto overscroll-contain border-t")} aria-live="polite">
      {entries.map((entry, index) => (
        <li
          key={`${entry.atMs}-${index}`}
          className={cn(
            "max-w-[85%] shrink-0 rounded-lg border px-3 py-2 text-sm wrap-anywhere",
            entry.role === "candidate" ? "self-end bg-muted" : "self-start bg-background",
          )}
        >
          <p className="text-xs font-medium text-muted-foreground">
            {entry.role === "interviewer" ? "Interviewer" : "You"}
          </p>
          <p className="whitespace-pre-wrap">{entry.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** Live, voice-only mock interview. Ends when time runs out or the student exits. */
export function VoiceSession({ session }: {
  session: SessionDetail;
  legacyCaptionAction?: typeof import("../actions").englishTranscriptAction;
}) {
  const live = useLiveInterview(session.id, session.transcript);
  const totalMs = session.durationMinutes * 60_000;
  const running = live.phase === "live" || live.phase === "reconnecting";

  if (live.phase === "analysing" || (live.phase === "error" && live.delivery)) {
    const failed = live.phase === "error";
    return (
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {!failed && <Spinner className="size-5" />}
              {failed ? "Your interview ended. The report is pending." : "Preparing your interview report…"}
            </CardTitle>
            {failed && <CardDescription role="alert">{live.error}</CardDescription>}
          </CardHeader>
          {failed && (
            <CardContent>
              <Button onClick={() => void live.retryAnalysis()}>
                <RotateCcwIcon />
                Try the analysis again
              </Button>
            </CardContent>
          )}
        </Card>
        {live.delivery && live.delivery.answers > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Delivery measurements</CardTitle>
              <CardDescription>
                {live.delivery.words} words across {live.delivery.answers} {live.delivery.answers === 1 ? "answer" : "answers"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DeliveryCharts transcript={live.transcript} pauseShare={live.delivery.pauseShare} />
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader><CardTitle>Interview transcript</CardTitle></CardHeader>
          <TranscriptLog entries={live.transcript} live={false} />
        </Card>
      </div>
    );
  }

  const limited = live.phase === "limited" || live.phase === "resetting";
  if (limited || live.phase === "idle" || live.phase === "connecting" || live.phase === "error") {
    const resuming = session.startedAt !== null;
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              {resuming ? "Rejoin your interview" : "Ready when you are"}
              <AiGeneratedBadge />
            </CardTitle>
            <CardDescription>
              A {session.durationMinutes}-minute spoken interview. The interviewer asks one question at a time and
              listens. Answer out loud in English. You can end it any time.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xs font-medium text-muted-foreground">Your interview context</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{session.context}</p>
            </div>
            {live.error && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                {live.error}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {limited ? (
                <Button size="lg" onClick={live.resetLimit} disabled={live.phase === "resetting"}>
                  {live.phase === "resetting" ? <Spinner /> : <RotateCcwIcon />}
                  {live.phase === "resetting" ? "Resetting…" : "Reset count"}
                </Button>
              ) : (
                <Button size="lg" onClick={() => void live.start()} disabled={live.phase === "connecting"}>
                  {live.phase === "connecting" ? <Spinner /> : <MicIcon />}
                  {live.phase === "connecting" ? "Connecting…" : resuming ? "Rejoin interview" : "Start interview"}
                </Button>
              )}
              {!limited && live.phase !== "connecting" && <ResetCountButton />}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Before you start</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p className="flex gap-2">
              <HeadphonesIcon className="mt-0.5 size-4 shrink-0" />
              Use headphones in a quiet room so the interviewer does not hear itself.
            </p>
            <p className="flex gap-2">
              <MicIcon className="mt-0.5 size-4 shrink-0" />
              After each question, you have {ANSWER_GRACE_SECONDS} seconds to start answering before a reminder.
              After the warning, you have eight more seconds to start before the interviewer moves on. You can also say “skip.”
            </p>
            <p className="flex gap-2">
              <ShieldCheckIcon className="mt-0.5 size-4 shrink-0" />
              Audio is streamed to the AI and never saved. Plato keeps only the written transcript and simple
              measurements such as pace and pauses.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const remaining = live.remainingMs ?? totalMs;
  const status = live.phase === "reconnecting"
    ? "Reconnecting…"
    : live.closing
      ? "Wrapping up"
      : live.interviewerSpeaking
        ? "Interviewer is speaking"
        : live.muted
          ? "You are muted"
          : "Listening";

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle className="text-base">Time left</CardTitle>
          <CardAction className="text-2xl font-semibold tabular-nums" aria-live="off">
            {clock(remaining)}
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <Progress value={(remaining / totalMs) * 100} aria-label="Time left in the interview" />

          <div className="flex flex-col items-center gap-3 py-2 text-center" role="status">
            <div
              className={cn(
                "flex size-20 items-center justify-center rounded-full border-2 transition-colors",
                live.interviewerSpeaking ? "border-primary bg-primary text-primary-foreground" : "border-border",
              )}
            >
              {live.phase === "reconnecting" ? (
                <Spinner className="size-6" />
              ) : live.interviewerSpeaking ? (
                <Volume2Icon className="size-8 animate-pulse" />
              ) : live.muted ? (
                <MicOffIcon className="size-8" />
              ) : (
                <MicIcon className="size-8" />
              )}
            </div>
            <p className="font-medium">{status}</p>
            <div className="h-1.5 w-32 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div
                className="h-full bg-primary transition-[width] duration-100"
                style={{ width: `${Math.round(live.micLevel * 100)}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="flex-1" onClick={live.toggleMute} aria-pressed={live.muted}>
              {live.muted ? <MicOffIcon /> : <MicIcon />}
              {live.muted ? "Unmute" : "Mute"}
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="flex-1" disabled={!running}>
                  <PhoneOffIcon />
                  End
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>End the interview now?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You will get feedback on what you have answered so far. You cannot continue this interview
                    afterwards.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep going</AlertDialogCancel>
                  <AlertDialogAction onClick={live.end}>End and get feedback</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>

      <Card className="min-h-0">
        <CardHeader>
          <CardTitle className="text-base">Live transcript</CardTitle>
          <CardDescription>Live speech recognition for both speakers. Words appear as they are recognized.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <TranscriptLog entries={live.transcript} live />
        </CardContent>
      </Card>
    </div>
  );
}

export { TranscriptLog };
