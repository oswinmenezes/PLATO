import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/dashboard-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import { listPracticeTopics } from "@/modules/quizzes";
import { getSmartPracticeRun } from "@/modules/smart-practice";
import { getAcademicQuiz } from "@/modules/smart-practice/academic";
import { SmartPracticeRunView } from "./smart-practice-run-view";

export const metadata: Metadata = { title: "Smart practice set · PLATO" };

export default async function SmartPracticeRunPage({
  params,
}: PageProps<"/student/practice/[runId]">) {
  const { runId } = await params;
  if (!z.guid().safeParse(runId).success) notFound();

  const viewer = await requireStudent();
  const supabase = await createClient();
  const [detail, topics] = await Promise.all([
    getSmartPracticeRun(supabase, viewer.userId, runId),
    listPracticeTopics(supabase),
  ]);
  if (!detail) {
    const run = await getAcademicQuiz(viewer.userId, runId);
    if (!run) notFound();
    return (
      <>
        <PageHeader title={run.topicId} description="Custom quiz · AI-generated practice"
          actions={<Button asChild variant="outline"><Link href="/student/practice"><ArrowLeftIcon /> All practice</Link></Button>} />
        <SmartPracticeRunView run={run} topicName={run.topicId} academic />
      </>
    );
  }

  const topicNames = new Map(topics.map((topic) => [topic.id, topic.name]));
  const topicName = topicNames.get(detail.topicId) ?? detail.topicId;
  const context = [
    detail.role || "Role not specified",
    detail.assessment,
    detail.run.difficulty,
  ].join(" · ");

  return (
    <>
      <PageHeader
        title={`${detail.companyName} practice`}
        description={`${context} · ${formatDateTime(detail.createdAt, viewer.timezone)}`}
        actions={
          <Button asChild variant="outline">
            <Link href="/student/practice">
              <ArrowLeftIcon />
              All practice
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Set focus</CardTitle>
          <CardDescription>These topics shape this set and the next adaptive one.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Badge>{topicName}</Badge>
          {detail.weakTopics
            .filter((topic) => topic.id !== detail.topicId)
            .map((topic) => (
              <Badge key={topic.id} variant="outline">{topic.name}</Badge>
            ))}
        </CardContent>
      </Card>

      <SmartPracticeRunView run={detail.run} topicName={topicName} />
    </>
  );
}
