"use client";

import { PlayIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { QUIZ_DIFFICULTIES, type QuizDifficulty } from "@/modules/quizzes/schema";
import type { QuizTopic } from "@/modules/quizzes/service";
import { startQuizAction } from "./actions";

const DIFFICULTY_LABEL: Record<QuizDifficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

/** Always-open setup: choose a topic and level, then take a five-question set. */
export function QuizSetupForm({ topics }: { topics: QuizTopic[] }) {
  const router = useRouter();
  const [topicId, setTopicId] = useState(topics[0]?.id ?? "");
  const [difficulty, setDifficulty] = useState<QuizDifficulty>("easy");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    start(async () => {
      const result = await startQuizAction({ topicId, difficulty });
      if (!result.ok) {
        setError(result.message);
        toast.error(result.message);
        return;
      }
      router.push(`/student/quizzes/${result.runId}`);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Start a practice quiz</CardTitle>
        <CardDescription>
          No schedule, registration or timer. Pick a topic and level; retakes are unlimited.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {topics.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No approved practice questions are available yet. Check back soon.
          </p>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5 sm:flex-row sm:items-end">
            <Field className="flex-1">
              <FieldLabel htmlFor="quiz-topic">Topic</FieldLabel>
              <Select value={topicId} onValueChange={setTopicId}>
                <SelectTrigger id="quiz-topic" className="w-full">
                  <SelectValue placeholder="Choose a topic" />
                </SelectTrigger>
                <SelectContent>
                  {topics.map((topic) => (
                    <SelectItem key={topic.id} value={topic.id}>
                      {topic.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>Practice only — these are not predicted test questions.</FieldDescription>
            </Field>
            <Field className="sm:w-44">
              <FieldLabel htmlFor="quiz-difficulty">Difficulty</FieldLabel>
              <Select value={difficulty} onValueChange={(value) => setDifficulty(value as QuizDifficulty)}>
                <SelectTrigger id="quiz-difficulty" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {QUIZ_DIFFICULTIES.map((level) => (
                    <SelectItem key={level} value={level}>
                      {DIFFICULTY_LABEL[level]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Button type="submit" disabled={pending || !topicId}>
              {pending ? "Preparing…" : "Start quiz"}
              <PlayIcon />
            </Button>
          </form>
        )}
        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}
