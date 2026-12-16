"use client";

import { ArrowLeftIcon, CircleCheckIcon, RotateCcwIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { AiGeneratedBadge } from "@/components/status-badge";
import { showXpGain } from "@/components/xp-gain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { QuizCompletion, QuizResultView, QuizRunDetail } from "@/modules/quizzes/service";
import { startQuizAction, submitQuizAnswersAction } from "../actions";

function answerText(result: QuizResultView, index: number): string {
  return result.options[index] ?? "Answer unavailable";
}

type RetakeResult = { ok: true; runId: string } | { ok: false; message: string };
type SubmitResult = { ok: true; result: QuizCompletion } | { ok: false; message: string };
type SubmitAnswers = (input: {
  runId: string;
  answers: { questionId: string; selectedIndex: number }[];
}) => Promise<SubmitResult>;

/**
 * In-progress runs hide the answer key; completed runs explain every answer.
 * Smart Practice supplies its own submit action, retake action and back link;
 * plain quizzes use the defaults below.
 */
export function QuizRunView({
  run,
  topicName,
  submitAnswers = submitQuizAnswersAction,
  retake,
  retakeLabel = "Try another set",
  backHref = "/student/quizzes",
  backLabel = "All quizzes",
}: {
  run: QuizRunDetail;
  topicName: string;
  submitAnswers?: SubmitAnswers;
  retake?: () => Promise<RetakeResult>;
  retakeLabel?: string;
  backHref?: string;
  backLabel?: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [improved, setImproved] = useState(false);
  const [pending, start] = useTransition();

  const completed = run.status === "completed";
  const answered = run.questions.filter((question) => selected[question.id] !== undefined).length;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    start(async () => {
      const result = await submitAnswers({
        runId: run.id,
        answers: run.questions.map((question) => ({
          questionId: question.id,
          selectedIndex: selected[question.id],
        })),
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setImproved(result.result.improved);
      if (result.result.xpAwarded > 0) {
        showXpGain(result.result.xpAwarded, result.result.xpTotal);
      }
      router.refresh();
    });
  }

  function nextSet() {
    start(async () => {
      const result = retake
        ? await retake()
        : await startQuizAction({ topicId: run.topicId, difficulty: run.difficulty });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      router.push(`/student/${retake ? "practice" : "quizzes"}/${result.runId}`);
    });
  }

  if (!completed) {
    return (
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Answer at your own pace</CardTitle>
            <CardDescription>
              Five practice questions on {topicName} · {run.difficulty}. There is no timer and retakes are
              unlimited. You will see explanations after you finish.
            </CardDescription>
          </CardHeader>
        </Card>
        {run.questions.map((question, position) => (
          <Card key={question.id}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                {position + 1}. {question.prompt}
                {question.source === "ai_generated" && <AiGeneratedBadge />}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <RadioGroup
                aria-label={`Answer for question ${position + 1}`}
                value={selected[question.id] === undefined ? "" : String(selected[question.id])}
                onValueChange={(value) =>
                  setSelected((current) => ({ ...current, [question.id]: Number(value) }))
                }
              >
                {question.options.map((option, index) => {
                  const id = `quiz-${question.id}-${index}`;
                  return (
                    <div key={id} className="flex items-center gap-3 rounded-md border p-3">
                      <RadioGroupItem value={String(index)} id={id} />
                      <Label htmlFor={id} className="flex-1 cursor-pointer font-normal">
                        {option}
                      </Label>
                    </div>
                  );
                })}
              </RadioGroup>
            </CardContent>
          </Card>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-4">
          <p className="text-sm text-muted-foreground tabular-nums">
            {answered}/{run.questions.length} answered
          </p>
          <Button type="submit" disabled={pending || answered !== run.questions.length}>
            {pending ? "Checking answers…" : "Submit & see answers"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CircleCheckIcon className="size-5 text-primary" />
            Quiz complete
          </CardTitle>
          <CardDescription>
            {topicName} · {run.difficulty}. Practice only — scored tests run in the Test App.
          </CardDescription>
          <CardAction className="flex items-center gap-2 text-2xl font-semibold tabular-nums">
            {run.score ?? 0}
            <span className="text-sm font-normal text-muted-foreground">
              / 100 · {run.correctCount ?? 0}/{run.total} correct
            </span>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Progress value={run.score ?? 0} aria-label="Quiz score" />
          <div className="flex flex-wrap items-center gap-2">
            {improved && <Badge>New topic best</Badge>}
            <Button asChild variant="outline" size="sm">
              <Link href={backHref}>
                <ArrowLeftIcon />
                {backLabel}
              </Link>
            </Button>
            <Button size="sm" disabled={pending} onClick={nextSet}>
              <RotateCcwIcon />
              {pending ? "Preparing…" : retakeLabel}
            </Button>
          </div>
        </CardContent>
      </Card>

      {run.results.map((result, position) => (
        <Card key={result.questionId}>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              {position + 1}. {result.prompt}
              {result.source === "ai_generated" && <AiGeneratedBadge />}
              <Badge variant={result.correct ? "secondary" : "outline"}>
                {result.correct ? <CircleCheckIcon /> : <XIcon />}
                {result.correct ? "Correct" : "Review"}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p>
              <span className="text-muted-foreground">You chose: </span>
              {answerText(result, result.selectedIndex)}
            </p>
            {!result.correct && (
              <p>
                <span className="text-muted-foreground">Correct answer: </span>
                {answerText(result, result.answerIndex)}
              </p>
            )}
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="text-xs font-medium text-muted-foreground">Explanation</p>
              <p className="mt-1">{result.explanation || "No explanation is stored for this question."}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
