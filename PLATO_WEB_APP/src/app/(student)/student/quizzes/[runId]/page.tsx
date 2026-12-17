import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import { getQuizRun, listQuizTopics } from "@/modules/quizzes";
import { QuizRunView } from "./quiz-run-view";

export const metadata: Metadata = { title: "Practice quiz · PLATO" };

export default async function QuizRunPage({
  params,
}: PageProps<"/student/quizzes/[runId]">) {
  const { runId } = await params;
  if (!z.guid().safeParse(runId).success) notFound();

  const viewer = await requireStudent();
  const supabase = await createClient();
  const [run, topics] = await Promise.all([
    getQuizRun(supabase, viewer.userId, runId),
    listQuizTopics(supabase),
  ]);
  if (!run) notFound();
  const topicName = topics.find((topic) => topic.id === run.topicId)?.name ?? run.topicId;

  return (
    <>
      <PageHeader
        title={topicName}
        description={`${run.difficulty} practice · ${formatDateTime(run.createdAt, viewer.timezone)}`}
        actions={
          <Button asChild variant="outline">
            <Link href="/student/quizzes">
              <ArrowLeftIcon />
              All quizzes
            </Link>
          </Button>
        }
      />
      <QuizRunView run={run} topicName={topicName} />
    </>
  );
}
