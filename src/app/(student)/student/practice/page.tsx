import { Building2Icon, HistoryIcon, GraduationCapIcon } from "lucide-react";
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
import { listPracticeTopics } from "@/modules/quizzes";
import { getWeakTopics, listPracticeTargets, listSmartPracticeSessions } from "@/modules/smart-practice";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AcademicSetup } from "./academic-setup";
import { PracticeSetupForm } from "./practice-setup-form";

export const metadata: Metadata = { title: "Smart practice · PLATO" };

export default async function SmartPracticePage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [targets, topics, weakTopics, companySessions, { data: academic }] = await Promise.all([
    listPracticeTargets(supabase, viewer.userId),
    listPracticeTopics(supabase),
    getWeakTopics(supabase, viewer.userId),
    listSmartPracticeSessions(supabase, viewer.userId),
    supabase.from("academic_practice_runs")
      .select("id, subject, difficulty, correct_count, created_at, completed_at")
      .eq("student_id", viewer.userId),
  ]);
  const topicNames = new Map(topics.map((topic) => [topic.id, topic.name]));

  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const sessions = [
    ...companySessions.map((session) => ({
      ...session,
      title: session.companyName,
      description: [session.role || "Role not specified", session.assessment, topicNames.get(session.topicId) ?? session.topicId].join(" · "),
      review: "Review & adapt",
    })),
    ...(academic ?? []).map((row) => ({
      title: row.subject, description: "Custom quiz", review: "Review & retry",
      runId: row.id, createdAt: row.created_at, difficulty: row.difficulty,
      total: 5, correctCount: row.correct_count, score: (row.correct_count ?? 0) * 20,
      weakTopicIds: [], status: row.completed_at ? "completed" : "in_progress",
    })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <PageHeader title="Smart practice" description="Create a quiz from your topics, sample questions or a PDF, or prepare for a company assessment." />
      <Tabs defaultValue="academic" className="gap-4">
        <TabsList aria-label="Practice type" className="w-full gap-1 p-1 group-data-horizontal/tabs:h-auto sm:w-fit">
          <TabsTrigger value="academic" className="h-11 gap-2 px-3 py-2 sm:px-5">
            <GraduationCapIcon className="max-[360px]:hidden" />
            Custom quiz
          </TabsTrigger>
          <TabsTrigger value="company" className="h-11 gap-2 px-3 py-2 sm:px-5">
            <Building2Icon className="max-[360px]:hidden" />
            Company
          </TabsTrigger>
        </TabsList>
        <TabsContent value="company">
          <PracticeSetupForm targets={targets} topics={topics} weakTopics={weakTopics} configured={configured} />
        </TabsContent>
        <TabsContent value="academic" forceMount className="data-[state=inactive]:hidden">
          <AcademicSetup configured={configured} />
        </TabsContent>
      </Tabs>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HistoryIcon className="size-4 text-muted-foreground" />
            Practice history
          </CardTitle>
          <CardDescription>Continue a quiz or review your answers and explanations.</CardDescription>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Building2Icon />
                </EmptyMedia>
                <EmptyTitle>No practice sets yet</EmptyTitle>
                <EmptyDescription>Choose Custom quiz or Company above to get started.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild variant="outline">
                  <Link href="/student/jobs">Browse target companies</Link>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <ul className="flex flex-col divide-y rounded-lg border">
              {sessions.map((session) => (
                <li key={session.runId} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/student/practice/${session.runId}`}
                      className="block truncate font-medium hover:underline"
                    >
                      {session.title}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {session.description}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatDateTime(session.createdAt, viewer.timezone)}
                      {session.weakTopicIds.length > 0
                        ? ` · ${session.weakTopicIds.length} weak topic${session.weakTopicIds.length === 1 ? "" : "s"}`
                        : ""}
                    </p>
                  </div>
                  <Badge variant="outline" className="capitalize">{session.difficulty}</Badge>
                  {session.status === "completed" ? (
                    <Badge variant="secondary" className="tabular-nums">
                      {session.score ?? 0}/100 · {session.correctCount ?? 0}/{session.total}
                    </Badge>
                  ) : (
                    <Badge variant="outline">In progress</Badge>
                  )}
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/student/practice/${session.runId}`}>
                      {session.status === "completed" ? session.review : "Continue"}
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
