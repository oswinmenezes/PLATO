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
import { getInterviewSession } from "@/modules/interviews";
import { englishTranscriptAction } from "../actions";
import { VoiceResults } from "./voice-results";
import { VoiceSession } from "./voice-session";

export const metadata: Metadata = { title: "Mock interview · PLATO" };

export default async function InterviewDetailPage({
  params,
}: PageProps<"/student/interviews/[sessionId]">) {
  const { sessionId } = await params;
  if (!z.guid().safeParse(sessionId).success) notFound();

  const viewer = await requireStudent();
  const supabase = await createClient();
  const session = await getInterviewSession(supabase, viewer.userId, sessionId);
  if (!session) notFound();

  return (
    <>
      <PageHeader
        title={[session.role, session.company].filter(Boolean).join(" · ") || "Mock interview"}
        description={`${session.interviewType} voice interview · ${session.durationMinutes} min · ${formatDateTime(session.createdAt, viewer.timezone)}`}
        actions={
          <Button asChild variant="outline">
            <Link href="/student/interviews">
              <ArrowLeftIcon />
              All interviews
            </Link>
          </Button>
        }
      />
      {session.status === "completed" ? <VoiceResults session={session} /> : (
        // Keep the action in Next's manifest for tabs running the old caption client.
        <VoiceSession session={session} legacyCaptionAction={englishTranscriptAction} />
      )}
    </>
  );
}
