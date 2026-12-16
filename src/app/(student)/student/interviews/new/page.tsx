import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getRoadmapOverview } from "@/modules/roadmap/service";
import { NewInterviewForm } from "./new-interview-form";

export const metadata: Metadata = { title: "New mock interview · PLATO" };

export default async function NewInterviewPage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const roadmap = await getRoadmapOverview(supabase, viewer.userId);
  const weakTopics = (roadmap.followingSlug ? roadmap.view?.weak : null)?.slice(0, 4).map((topic) => topic.name) ?? [];

  return (
    <>
      <PageHeader
        title="New mock interview"
        description="Describe the interview you want, pick a length, then talk to Plato's AI interviewer."
      />
      <NewInterviewForm
        configured={Boolean(process.env.GEMINI_API_KEY?.trim())}
        suggestedContext={weakTopics.length > 0 ? `Include questions on my weak topics: ${weakTopics.join(", ")}.` : ""}
      />
    </>
  );
}
