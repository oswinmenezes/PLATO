"use client";

import { CircleCheckIcon, CircleXIcon, ClipboardCheckIcon, RotateCcwIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { cn } from "cn";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import type { CheckQuestion, CheckResult } from "@/modules/roadmap/service";
import { showXpGain } from "@/components/xp-gain";
import { loadCheckAction, submitCheckAction } from "../actions";

/** Short MCQ check, graded on the server. Answers are shown only after submitting. */
export function TopicCheck({ topicId, done }: { topicId: string; done: boolean }) {
  const [questions, setQuestions] = useState<CheckQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<CheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const begin = () =>
    start(async () => {
      setError(null);
      setResult(null);
      setAnswers({});
      const qs = await loadCheckAction(topicId);
      if (!qs.length) setError("This topic has no check yet.");
      setQuestions(qs);
    });

  if (!questions) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheckIcon className="size-4 text-primary" />
            Test yourself (optional)
          </CardTitle>
          <CardDescription>
            Three quick questions. Get two right to {done ? "refresh your mastery" : "prove this topic and earn XP"}.
            Unlimited retakes.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-3">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button onClick={begin} disabled={pending}>
            {pending ? <Spinner /> : <ClipboardCheckIcon />}
            {done ? "Retake the check" : "Take the check"}
          </Button>
        </CardFooter>
      </Card>
    );
  }

  const byId = new Map(result?.results.map((r) => [r.id, r]));
  const allAnswered = questions.every((q) => answers[q.id] !== undefined);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardCheckIcon className="size-4 text-primary" />
          Topic check
        </CardTitle>
        <CardDescription>{questions.length} questions · pass with two thirds correct</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {result && (
          <Alert variant={result.passed ? "default" : "destructive"}>
            {result.passed ? <CircleCheckIcon /> : <CircleXIcon />}
            <AlertTitle>
              {result.score} of {result.total} correct · {result.passed ? "Passed" : "Not passed yet"}
            </AlertTitle>
            <AlertDescription>
              {result.passed
                ? result.xpAwarded > 0
                  ? `Topic proven. +${result.xpAwarded} XP added to your total.`
                  : "Nice. Your topic mastery has been updated."
                : "Read the explanations below, revise the key points, and try again."}
            </AlertDescription>
          </Alert>
        )}
        {questions.map((q, n) => {
          const r = byId.get(q.id);
          return (
            <fieldset key={q.id} className="flex flex-col gap-3" disabled={Boolean(result) || pending}>
              <legend className="mb-3 font-medium">
                {n + 1}. {q.prompt}
              </legend>
              <RadioGroup
                value={answers[q.id] === undefined ? "" : String(answers[q.id])}
                onValueChange={(v) => setAnswers((a) => ({ ...a, [q.id]: Number(v) }))}
              >
                {q.options.map((o) => {
                  const id = `${q.id}-${o.i}`;
                  const isCorrect = r && o.i === r.correct;
                  const isWrongPick = r && o.i === r.chosen && o.i !== r.correct;
                  return (
                    <div
                      key={o.i}
                      className={cn(
                        "flex items-center gap-3 rounded-md border p-3",
                        isCorrect && "border-primary bg-primary/5",
                        isWrongPick && "border-destructive bg-destructive/5",
                      )}
                    >
                      <RadioGroupItem value={String(o.i)} id={id} />
                      <Label htmlFor={id} className="flex-1 font-normal">
                        {o.text}
                      </Label>
                      {isCorrect && <CircleCheckIcon className="size-4 text-primary" aria-label="Correct answer" />}
                      {isWrongPick && <CircleXIcon className="size-4 text-destructive" aria-label="Your answer, incorrect" />}
                    </div>
                  );
                })}
              </RadioGroup>
              {r && <p className="text-sm text-muted-foreground">{r.explanation}</p>}
            </fieldset>
          );
        })}
        {error && <p className="text-sm text-destructive">{error}</p>}
      </CardContent>
      <CardFooter className="gap-2">
        {result ? (
          <Button variant="outline" onClick={begin} disabled={pending}>
            {pending ? <Spinner /> : <RotateCcwIcon />}
            Try again
          </Button>
        ) : (
          <Button
            disabled={!allAnswered || pending}
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await submitCheckAction(topicId, answers);
                if (r.ok) {
                  setResult(r.result);
                  showXpGain(r.result.xpAwarded, r.result.xpTotal);
                }
                else setError(r.message);
              })
            }
          >
            {pending && <Spinner />}
            Submit answers
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
