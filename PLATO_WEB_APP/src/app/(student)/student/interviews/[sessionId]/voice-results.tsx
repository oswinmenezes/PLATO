"use client";

import { ArrowRightIcon, ArrowUpRightIcon, CheckIcon, CircleCheckIcon, SparklesIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { AiGeneratedBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { ANALYSIS_DIMENSIONS, DIMENSION_LABEL, SCORE_WEIGHTS, type DeliveryMetrics } from "@/modules/ai/voice-interview-schema";
import type { SessionDetail, SuggestionView } from "@/modules/interviews/service";
import { setInterviewSuggestionAction } from "../actions";
import { TranscriptLog } from "./voice-session";

const STATUS_LABEL: Record<string, string> = {
  suggested: "Suggested",
  accepted: "In today's work",
  done: "Done",
  dismissed: "Dismissed",
};

const ENDED_LABEL: Record<string, string> = {
  time_up: "Ended when time ran out",
  user_exit: "Ended early by you",
  connection_lost: "Ended after the connection dropped",
};

function metricTiles(metrics: DeliveryMetrics) {
  return [
    {
      label: "Pace",
      value: metrics.wordsPerMinute === null ? "–" : `${metrics.wordsPerMinute} wpm`,
      hint: "110–170 words per minute is easy to follow",
    },
    {
      label: "Filler words",
      value: `${metrics.fillersPer100Words} / 100 words`,
      hint: `${metrics.fillerCount} heard (um, uh, basically…). Recognition may miss some.`,
    },
    {
      label: "Response time",
      value: metrics.averageLatencySeconds === null ? "–" : `${metrics.averageLatencySeconds} s`,
      hint: "Average pause before you started answering",
    },
    {
      label: "Long pauses",
      value: String(metrics.longPauses),
      hint: "Silences over 2 seconds in the middle of an answer",
    },
    {
      label: "Vocabulary range",
      value: metrics.vocabularyRichness === null ? "–" : `${Math.round(metrics.vocabularyRichness * 100)}%`,
      hint: "Share of distinct words in every 50-word stretch",
    },
    {
      label: "Answers",
      value: String(metrics.answers),
      hint: `About ${metrics.averageAnswerWords} words each`,
    },
  ];
}

function List({ title, values }: { title: string; values: string[] }) {
  if (values.length === 0) return null;
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-4">
        {values.map((value) => (
          <li key={value} className="text-sm">{value}</li>
        ))}
      </ul>
    </div>
  );
}

function SuggestionRow({
  suggestion,
  busy,
  onAct,
}: {
  suggestion: SuggestionView;
  busy: boolean;
  onAct: (status: "accepted" | "dismissed") => void;
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{suggestion.title}</p>
        <p className="text-xs text-muted-foreground">{suggestion.reason}</p>
      </div>
      <Badge variant="outline" className="shrink-0 text-xs tabular-nums">{suggestion.minutes} min</Badge>
      {suggestion.status === "suggested" ? (
        <div className="flex shrink-0 gap-2">
          <Button size="sm" disabled={busy} onClick={() => onAct("accepted")}>
            <CheckIcon />
            Add to today
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => onAct("dismissed")}>
            <XIcon />
            Dismiss
          </Button>
        </div>
      ) : (
        <Badge variant={suggestion.status === "dismissed" ? "outline" : "secondary"} className="shrink-0">
          {STATUS_LABEL[suggestion.status] ?? suggestion.status}
        </Badge>
      )}
    </li>
  );
}

/** Feedback for a finished voice interview. Every score is AI-generated practice feedback. */
export function VoiceResults({ session }: { session: SessionDetail }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busySuggestion, setBusySuggestion] = useState<string | null>(null);
  const metrics = session.analysis?.metrics ?? null;
  const feedback = session.analysis?.feedback ?? null;

  function actOnSuggestion(suggestionId: string, status: "accepted" | "dismissed") {
    setBusySuggestion(suggestionId);
    start(async () => {
      const ok = await setInterviewSuggestionAction({ suggestionId, status });
      setBusySuggestion(null);
      if (!ok) {
        toast.error("Could not save that choice. Please try again.");
        return;
      }
      toast.success(status === "accepted" ? "Added to today's work" : "Suggestion dismissed");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <CircleCheckIcon className="size-5" />
            Interview complete
            <AiGeneratedBadge />
          </CardTitle>
          <CardDescription>
            {session.endedReason ? `${ENDED_LABEL[session.endedReason]}. ` : ""}
            {feedback && (feedback.scores.knowledge
              ? "The overall score uses the weights shown below. "
              : "This earlier interview used the average of five scores. ")}
            AI feedback is for practice only.
          </CardDescription>
          {session.overallScore !== null && (
            <CardAction className="flex items-baseline gap-1 text-3xl font-semibold tabular-nums">
              {session.overallScore}
              <span className="text-sm font-normal text-muted-foreground">/ 100</span>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {feedback ? (
            <>
              <Progress value={session.overallScore ?? 0} aria-label="Overall interview score" />
              {feedback.summary && <p className="text-sm">{feedback.summary}</p>}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              There was not enough speech to score this interview fairly. Try a longer session and answer each
              question out loud in a few sentences.
            </p>
          )}
        </CardContent>
      </Card>

      {feedback && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">How you did</CardTitle>
            <CardDescription>
              Scored from your transcript and the delivery measurements below. Accent is never scored.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-4">
              {ANALYSIS_DIMENSIONS.map((dimension) => {
                const item = feedback.scores[dimension];
                if (!item) return null;
                return (
                  <li key={dimension} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">
                        {DIMENSION_LABEL[dimension]}
                        {feedback.scores.knowledge && <span className="text-muted-foreground"> · {SCORE_WEIGHTS[dimension]}%</span>}
                      </span>
                      <span className="tabular-nums">{item.score}/100</span>
                    </div>
                    <Progress value={item.score} aria-label={`${DIMENSION_LABEL[dimension]} score`} />
                    {item.note && <p className="text-xs text-muted-foreground">{item.note}</p>}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {metrics && metrics.answers > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Delivery measurements</CardTitle>
            <CardDescription>Measured by Plato from your microphone and transcript, not by the AI.</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {metricTiles(metrics).map((tile) => (
                <div key={tile.label} className="rounded-lg border p-3">
                  <dt className="text-xs text-muted-foreground">{tile.label}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{tile.value}</dd>
                  <dd className="text-xs text-muted-foreground">{tile.hint}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      )}

      {feedback && (feedback.strengths.length > 0 || feedback.improvements.length > 0 || feedback.betterPhrasing.length > 0) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              Coaching notes
              <AiGeneratedBadge />
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <List title="Strengths" values={feedback.strengths} />
              <List title="Improve next time" values={feedback.improvements} />
            </div>
            {feedback.betterPhrasing.length > 0 && (
              <div className="rounded-lg border p-3">
                <p className="text-xs font-medium text-muted-foreground">Stronger ways to say it</p>
                <ul className="mt-2 flex flex-col gap-2">
                  {feedback.betterPhrasing.map((item) => (
                    <li key={item.said} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-muted-foreground line-through">{item.said}</span>
                      <ArrowRightIcon className="size-3.5 shrink-0" aria-label="try instead" />
                      <span>{item.tryInstead}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {session.suggestions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <SparklesIcon className="size-4" />
              What to practise next
            </CardTitle>
            <CardDescription>
              AI-generated suggestions from this interview. Accept one to put it in today&apos;s work; finishing it
              pays no extra XP.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2">
              {session.suggestions.map((suggestion) => (
                <SuggestionRow
                  key={suggestion.id}
                  suggestion={suggestion}
                  busy={pending && busySuggestion === suggestion.id}
                  onAct={(status) => actOnSuggestion(suggestion.id, status)}
                />
              ))}
            </ul>
            {session.suggestions.some((s) => s.status === "accepted") && (
              <Button asChild variant="link" size="sm" className="mt-3 px-0">
                <Link href="/student/my-learning">
                  See today&apos;s work
                  <ArrowUpRightIcon />
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <Collapsible>
          <CardHeader>
            <CardTitle className="text-base">Transcript</CardTitle>
            <CardDescription>What was said, from automatic speech recognition. No audio was kept.</CardDescription>
            <CardAction>
              <CollapsibleTrigger asChild>
                <Button variant="outline" size="sm">Show or hide</Button>
              </CollapsibleTrigger>
            </CardAction>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="p-0">
              <div className="border-t">
                <TranscriptLog entries={session.transcript} live={false} />
              </div>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </div>
  );
}
