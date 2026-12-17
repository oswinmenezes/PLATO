import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard-shell";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getActiveRoadmap } from "@/modules/roadmap/service";
import { ResetCountButton } from "../reset-count-button";
import { NewInterviewForm } from "./new-interview-form";

export const metadata: Metadata = { title: "New mock interview · PLATO" };

export default function NewInterviewPage() {
  return (
    <>
      <Suspense
        fallback={
          <PageHeader
            title="New mock interview"
            actions={<ResetCountButton />}
            description="Describe the interview you want, pick a length, then talk to Plato's AI interviewer."
          />
        }
      >
        <InterviewHeader />
      </Suspense>
      <Suspense
        fallback={
          <NewInterviewForm
            configured={Boolean(process.env.GEMINI_API_KEY?.trim())}
            suggestedContext=""
          />
        }
      >
        <InterviewSuggestions />
      </Suspense>
    </>
  );
}

async function InterviewHeader() {
  await requireStudent();
  return (
    <PageHeader
      title="New mock interview"
      actions={<ResetCountButton />}
      description="Describe the interview you want, pick a length, then talk to Plato's AI interviewer."
    />
  );
}

async function InterviewSuggestions() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const roadmap = await getActiveRoadmap(supabase, viewer.userId);
  const weakTopics =
    (roadmap.followingSlug ? roadmap.view?.weak : null)?.slice(0, 4).map((topic) => topic.name) ?? [];
  return (
    <NewInterviewForm
      configured={Boolean(process.env.GEMINI_API_KEY?.trim())}
      suggestedContext={
        weakTopics.length > 0 ? `Include questions on my weak topics: ${weakTopics.join(", ")}.` : ""
      }
    />
  );
}
