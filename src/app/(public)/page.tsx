import { ArrowDown, ArrowRight, ArrowUpRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { FeatureArt } from "./feature-art";

export const metadata: Metadata = {
  title: "PLATO · Campus placements",
  description: "Prepare for interviews, find student talent and manage campus placements with PLATO.",
};

const audiences = [
  {
    role: "student",
    title: "Students",
    text: "Build skills with a learning plan for your target role. Take mock interviews, get feedback and apply for jobs that fit your strengths.",
    action: "Join as a student",
  },
  {
    role: "org_staff",
    title: "Placement cells",
    text: "Manage student records, verify academic details and track placement readiness. Organise assessments and campus events for your students.",
    action: "Join as an institution",
  },
  {
    role: "company_staff",
    title: "Companies",
    text: "Find students across colleges, compare their skills with your hiring requirements and shortlist candidates for open roles.",
    action: "Join as a company",
  },
] as const;

const questions = [
  [
    "Can I start before my college joins?",
    "Yes. Sign up as a student with your personal email to start practising. You can link your college later with a join code.",
  ],
  [
    "What does a placement cell verify?",
    "College staff check academic records so recruiters can tell which details the institution has verified. Placement teams can also organise events and assessments.",
  ],
  [
    "Who can see my student profile?",
    "You choose whether approved companies can find you in recruiter searches. You can turn discovery off in your profile. Applying for a job asks for separate permission to share your application with that company.",
  ],
  [
    "How do companies and colleges register?",
    "Choose Company or Institution when you sign up. Submit your organisation’s details for PLATO to review. If your college has invited you, sign up with the email address on the invitation.",
  ],
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 sm:px-8">
        <section className="flex min-h-[calc(100dvh-4rem)] flex-col items-center justify-center py-10 text-center">
          <h1 className="max-w-[12ch] text-balance text-[clamp(3.25rem,7.2vw,5.75rem)] leading-[1.02] font-semibold tracking-[-0.055em] sm:max-w-none">
            From campus to career.
          </h1>
          <p className="mt-6 max-w-[40rem] text-balance text-base leading-relaxed text-muted-foreground sm:text-xl sm:leading-8">
            PLATO helps students prepare for interviews, placement cells verify academic records and
            companies find skilled candidates.
          </p>
          <div className="mt-8 grid w-full max-w-56 gap-3 sm:flex sm:max-w-none sm:justify-center">
            <Button asChild size="lg">
              <Link href="/signup">
                Get started <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#features">
                Explore PLATO <ArrowDown />
              </a>
            </Button>
          </div>
        </section>

        <section id="features" aria-labelledby="features-heading" className="scroll-mt-24">
          <h2 id="features-heading" className="sr-only">
            What can you do with PLATO?
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {audiences.map(({ role, title, text, action }) => (
              <article key={role} className="flex flex-col overflow-hidden rounded-2xl border bg-card">
                <div className="grid h-40 place-items-center bg-muted/60 lg:h-44">
                  <FeatureArt role={role} />
                </div>
                <div className="flex flex-1 flex-col p-6 lg:p-7">
                  <h3 className="text-2xl font-semibold tracking-tight">{title}</h3>
                  <p className="mt-3 mb-7 text-[15px] leading-6 text-muted-foreground">{text}</p>
                  <Link
                    href={`/signup?role=${role}`}
                    className="mt-auto inline-flex w-fit items-center gap-2 rounded-sm text-sm font-semibold underline-offset-4 hover:underline"
                  >
                    {action}
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section
          id="questions"
          className="grid scroll-mt-20 gap-7 py-20 md:grid-cols-[1fr_2fr] lg:py-28"
        >
          <h2 className="text-3xl font-semibold tracking-tight">Common questions</h2>
          <div className="divide-y border-y">
            {questions.map(([question, answer]) => (
              <details key={question} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-medium [&::-webkit-details-marker]:hidden">
                  {question}
                  <Plus aria-hidden="true" className="size-4 shrink-0 group-open:rotate-45" />
                </summary>
                <p className="max-w-prose pb-5 text-[15px] leading-relaxed text-muted-foreground">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-7 sm:px-8">
          <Brand />
          <nav aria-label="Account" className="flex gap-5 text-sm">
            <Link href="/login" className="hover:underline">
              Log in
            </Link>
            <Link href="/signup" className="hover:underline">
              Sign up
            </Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
