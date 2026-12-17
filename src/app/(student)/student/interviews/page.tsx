import { ArrowRightIcon, MicIcon, SparklesIcon } from "lucide-react";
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
import { listInterviewSessions } from "@/modules/interviews";
import { ResetCountButton } from "./reset-count-button";

export const metadata: Metadata = { title: "Mock interviews · PLATO" };

export default async function InterviewsPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const sessions = await listInterviewSessions(supabase, viewer.userId);
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());

  return (
    <>
      <PageHeader
        title="Mock interviews"
        description="Spoken interviews with an AI interviewer, then a score for knowledge, confidence, relevance, clarity, fluency and vocabulary."
        actions={
          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            <ResetCountButton />
            <Button asChild>
              <Link href="/student/interviews/new">
                <MicIcon />
                Start an interview
              </Link>
            </Button>
          </div>
        }
      />

      <Card className="border-primary/25 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <SparklesIcon className="size-4 text-primary" />
            Practice, not prediction
          </CardTitle>
          <CardDescription>
            Questions and scores are AI-generated practice feedback. Plato does not know what will appear in a real
            interview. Audio is never saved; only the transcript is kept. You get 5 interviews per 24 hours. Resetting the count keeps your interview history.
          </CardDescription>
        </CardHeader>
        {!configured && (
          <CardContent className="pt-0 text-sm text-muted-foreground">
            Voice interviews are unavailable until the server has a Gemini key.
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your interviews</CardTitle>
          <CardDescription>
            Revisit any session to read the transcript, your scores and the suggestions Plato made.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MicIcon />
                </EmptyMedia>
                <EmptyTitle>No mock interviews yet</EmptyTitle>
                <EmptyDescription>
                  Describe the interview you want, pick a length and start talking.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild>
                  <Link href="/student/interviews/new">Start your first interview</Link>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <ul className="flex flex-col divide-y rounded-lg border">
              {sessions.map((session) => (
                <li key={session.id} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/student/interviews/${session.id}`} className="block truncate font-medium hover:underline">
                      {[session.role, session.company].filter(Boolean).join(" · ") || session.context.slice(0, 80) || "General practice"}
                    </Link>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatDateTime(session.createdAt, viewer.timezone)}
                    </p>
                  </div>
                  <Badge variant="outline" className="capitalize">
                    {session.interviewType}
                  </Badge>
                  <Badge variant="outline" className="tabular-nums">{session.durationMinutes} min</Badge>
                  {session.status === "completed" ? (
                    <Badge variant="secondary" className="tabular-nums">
                      {session.overallScore === null ? "Too short" : `${session.overallScore} / 100`}
                    </Badge>
                  ) : (
                    <Badge variant="outline">Not finished</Badge>
                  )}
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/student/interviews/${session.id}`}>
                      {session.status === "completed" ? "Review" : "Open"}
                      <ArrowRightIcon />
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
