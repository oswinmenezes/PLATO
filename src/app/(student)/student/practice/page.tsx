import { Building2Icon, HistoryIcon, SparklesIcon } from "lucide-react";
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
import { PracticeSetupForm } from "./practice-setup-form";

export const metadata: Metadata = { title: "Smart practice · PLATO" };

export default async function SmartPracticePage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [targets, topics, weakTopics, sessions] = await Promise.all([
    listPracticeTargets(supabase, viewer.userId),
    listPracticeTopics(supabase),
    getWeakTopics(supabase, viewer.userId),
    listSmartPracticeSessions(supabase, viewer.userId),
  ]);
  const topicNames = new Map(topics.map((topic) => [topic.id, topic.name]));

  return (
    <>
      <PageHeader
        title="Smart practice"
        description="Company-specific MCQ sets built from your saved targets and the topics you keep missing."
      />

      <Card className="border-primary/25 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <SparklesIcon className="size-4 text-primary" />
            Practice, not a predicted test
          </CardTitle>
          <CardDescription>
            Every set uses approved verified questions first. If a topic needs more, Gemini writes clearly labelled
            questions whose options and answers are checked before they are stored. Scored assessments still run in
            the Test App.
          </CardDescription>
        </CardHeader>
      </Card>

      <PracticeSetupForm
        targets={targets}
        topics={topics}
        weakTopics={weakTopics}
        configured={Boolean(process.env.GEMINI_API_KEY?.trim())}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HistoryIcon className="size-4 text-muted-foreground" />
            Practice history
          </CardTitle>
          <CardDescription>Review answers, then start an adaptive set focused on what you missed.</CardDescription>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Building2Icon />
                </EmptyMedia>
                <EmptyTitle>No practice sets yet</EmptyTitle>
                <EmptyDescription>Choose a company, role and assessment above to start one.</EmptyDescription>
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
                <li key={session.id} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/student/practice/${session.runId}`}
                      className="block truncate font-medium hover:underline"
                    >
                      {session.companyName}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {[session.role || "Role not specified", session.assessment, topicNames.get(session.topicId) ?? session.topicId]
                        .join(" · ")}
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
                      {session.status === "completed" ? "Review & adapt" : "Continue"}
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
