import { ArrowLeftIcon, ArrowRightIcon, ClockIcon, ExternalLinkIcon, InfoIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/dashboard-shell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getLesson } from "@/modules/roadmap/service";
import { LessonStateBadge, MasteryBadge } from "../mastery-badge";
import { StartRoadmapButton } from "../start-roadmap-button";
import { TopicCheck } from "./topic-check";

export const metadata: Metadata = { title: "Lesson · PLATO" };

export default async function LessonPage({ params }: PageProps<"/student/roadmap/[lessonId]">) {
  const { lessonId } = await params;
  const viewer = await requireStudent();
  if (!z.guid().safeParse(lessonId).success) notFound();
  const lesson = await getLesson(await createClient(), viewer.userId, lessonId);
  if (!lesson) notFound();

  return (
    <>
      <div className="flex flex-col gap-2">
        <Link href="/student/roadmap" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-4" />
          {lesson.roadmapTitle} · {lesson.milestone.position}. {lesson.milestone.title}
        </Link>
        <div className="flex items-start justify-between gap-3">
          <PageHeader title={lesson.title} description={lesson.summary} />
          <div className="flex shrink-0 items-center gap-2 pt-1">
            {lesson.mastery && <MasteryBadge level={lesson.mastery.level} />}
            <LessonStateBadge done={lesson.done} mastery={null} />
          </div>
        </div>
      </div>

      {!lesson.following && (
        <Alert>
          <InfoIcon />
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>Start this roadmap to track lessons and earn XP for completing them.</span>
            <StartRoadmapButton roadmapId={lesson.roadmapId} label="Start roadmap" />
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Key points</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="flex list-disc flex-col gap-2 pl-5">
                {lesson.keyPoints.map((k) => (
                  <li key={k}>{k}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <TopicCheck topicId={lesson.topicId} done={lesson.done} />
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>About this lesson</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p className="flex items-center gap-2">
                <ClockIcon className="size-4 text-muted-foreground" />
                About {lesson.estMinutes} minutes of study
              </p>
              {lesson.lastAttempt && (
                <p className="text-muted-foreground">
                  Last check: {lesson.lastAttempt.score}/{lesson.lastAttempt.total} ({lesson.lastAttempt.passed ? "passed" : "not passed"})
                </p>
              )}
            </CardContent>
          </Card>
          {lesson.resources.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Study resources</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-2 text-sm">
                  {lesson.resources.map((r) => (
                    <li key={r.url}>
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 underline-offset-4 hover:underline">
                        <ExternalLinkIcon className="size-4 shrink-0 text-muted-foreground" />
                        {r.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          <div className="flex justify-between gap-2">
            {lesson.prevId ? (
              <Button asChild variant="outline">
                <Link href={`/student/roadmap/${lesson.prevId}`}>
                  <ArrowLeftIcon />
                  Previous
                </Link>
              </Button>
            ) : (
              <span />
            )}
            {lesson.nextId && (
              <Button asChild variant="outline">
                <Link href={`/student/roadmap/${lesson.nextId}`}>
                  Next
                  <ArrowRightIcon />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
