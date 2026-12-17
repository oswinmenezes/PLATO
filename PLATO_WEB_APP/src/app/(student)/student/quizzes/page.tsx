import { ClipboardCheckIcon, HistoryIcon, TrophyIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import { listQuizRuns, listQuizTopics } from "@/modules/quizzes";
import { QuizSetupForm } from "./quiz-setup-form";

export const metadata: Metadata = { title: "Aptitude quizzes · PLATO" };

export default async function QuizzesPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [topics, runs] = await Promise.all([
    listQuizTopics(supabase),
    listQuizRuns(supabase, viewer.userId),
  ]);
  const topicNames = new Map(topics.map((topic) => [topic.id, topic.name]));

  const byTopic = topics
    .map((topic) => {
      const completed = runs.filter(
        (run) => run.topicId === topic.id && run.status === "completed" && run.score !== null,
      );
      return {
        topic,
        attempts: completed.length,
        best: completed.length ? Math.max(...completed.map((run) => run.score!)) : null,
      };
    })
    .filter((row) => row.attempts > 0);

  return (
    <>
      <Link href="/student/events#setup" className="text-sm underline">Taking a proctored quiz? Set up the Plato Exam App</Link>
      <PageHeader
        title="Aptitude quizzes"
        description="Short practice sets you can start any time. Retake as often as you like."
      />

      <Card className="border-primary/25 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardCheckIcon className="size-4 text-primary" />
            Practice, not assessment
          </CardTitle>
          <CardDescription>
            These questions are curated and reviewed, but none is a predicted test question. Scored tests still run
            in the Test App. Plato uses practice scores only to suggest what to revise.
          </CardDescription>
        </CardHeader>
      </Card>

      <QuizSetupForm topics={topics} />

      {byTopic.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrophyIcon className="size-4 text-primary" />
              Your results by topic
            </CardTitle>
            <CardDescription>Best score across every completed practice set.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-wrap gap-3">
              {byTopic.map(({ topic, attempts, best }) => (
                <li key={topic.id} className="flex min-w-44 flex-col gap-1 rounded-lg border p-3">
                  <p className="text-sm font-medium">{topic.name}</p>
                  <p className="text-2xl font-semibold tabular-nums">{best}/100</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {attempts} completed attempt{attempts === 1 ? "" : "s"}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HistoryIcon className="size-4 text-muted-foreground" />
            Quiz history
          </CardTitle>
          <CardDescription>Open any set to review your answers and explanations.</CardDescription>
        </CardHeader>
        <CardContent>
          {runs.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ClipboardCheckIcon />
                </EmptyMedia>
                <EmptyTitle>No quizzes yet</EmptyTitle>
                <EmptyDescription>Choose a topic above to start your first practice set.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild variant="outline">
                  <Link href="/student/my-learning">See today&apos;s work</Link>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <ul className="flex flex-col divide-y rounded-lg border">
              {runs.map((run) => (
                <li key={run.id} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/student/quizzes/${run.id}`} className="block truncate font-medium hover:underline">
                      {topicNames.get(run.topicId) ?? run.topicId}
                    </Link>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatDateTime(run.createdAt, viewer.timezone)}
                    </p>
                  </div>
                  <Badge variant="outline" className="capitalize">{run.difficulty}</Badge>
                  {run.status === "completed" ? (
                    <Badge variant="secondary" className="tabular-nums">
                      {run.score ?? 0}/100 · {run.correctCount ?? 0}/{run.total}
                    </Badge>
                  ) : (
                    <Badge variant="outline">In progress</Badge>
                  )}
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/student/quizzes/${run.id}`}>
                      {run.status === "completed" ? "Review" : "Continue"}
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
