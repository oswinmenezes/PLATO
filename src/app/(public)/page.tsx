import {
  ArrowRightIcon,
  BarChart3Icon,
  BookOpenCheckIcon,
  BriefcaseIcon,
  Building2Icon,
  CalendarCheckIcon,
  CheckCircle2Icon,
  GraduationCapIcon,
  MapIcon,
  MessagesSquareIcon,
  RouteIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TargetIcon,
  TrophyIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { SiteHeader } from "@/components/site-header";
import { VerifiedTick } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const JOIN = [
  { href: "/signup?role=student", label: "I'm a student", icon: GraduationCapIcon, variant: "default" as const },
  { href: "/signup?role=org_staff", label: "I'm a college", icon: Building2Icon, variant: "outline" as const },
  { href: "/signup?role=company_staff", label: "I'm a company", icon: BriefcaseIcon, variant: "outline" as const },
];

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: RouteIcon,
    title: "Personalized roadmap",
    text: "A clear, role-based learning path so students always know what to study next.",
  },
  {
    icon: BookOpenCheckIcon,
    title: "Practice that counts",
    text: "Quizzes, coding prep, and topic checks that build real skill — not just streaks for show.",
  },
  {
    icon: MessagesSquareIcon,
    title: "AI mock interviews",
    text: "Voice-based interview practice with honest feedback on clarity, relevance, and confidence.",
  },
  {
    icon: ShieldCheckIcon,
    title: "Verified profiles",
    text: "Academic records and coding profiles verified once, so recruiters trust what they see.",
  },
  {
    icon: BarChart3Icon,
    title: "Readiness insights",
    text: "Colleges see department-level readiness. Companies see where prepared talent is coming from.",
  },
  {
    icon: CalendarCheckIcon,
    title: "Drives, tests & events",
    text: "Run assessments, placement drives, and contests from one place — from invite to shortlist.",
  },
];

const AUDIENCES: {
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
  cta: string;
  points: string[];
}[] = [
  {
    title: "For students",
    description: "Stop guessing. Follow a plan, practice daily, and show up to placements prepared.",
    icon: GraduationCapIcon,
    href: "/signup?role=student",
    cta: "Start preparing",
    points: [
      "Daily study plan built around your goals",
      "Mock interviews, quizzes, and coding practice",
      "Track XP, streaks, and real progress",
      "Apply to jobs with a verified profile",
    ],
  },
  {
    title: "For colleges",
    description: "Bring your students onto one platform and see who’s ready before placement season hits.",
    icon: Building2Icon,
    href: "/signup?role=org_staff",
    cta: "Partner as a college",
    points: [
      "Onboard students with join codes in bulk",
      "Verify academic records once, use everywhere",
      "Track readiness by department and year",
      "Run college contests and placement prep",
    ],
  },
  {
    title: "For companies",
    description: "Hire from a pool of prepared, verified candidates — not just resumes.",
    icon: BriefcaseIcon,
    href: "/signup?role=company_staff",
    cta: "Hire with PLATO",
    points: [
      "Post jobs and manage applicants in one pipeline",
      "See verified academics and real skill signals",
      "Discover talent across partner colleges",
      "Reach candidates who are actually placement-ready",
    ],
  },
];

const STEPS = [
  {
    title: "Create your account",
    text: "Students join directly. Colleges and companies register and get verified by PLATO.",
    icon: UserPlusIcon,
  },
  {
    title: "Prepare & verify",
    text: "Students follow their roadmap and practice. Colleges verify records. Profiles become trusted.",
    icon: VerifiedTick,
  },
  {
    title: "Connect & hire",
    text: "Companies post roles, colleges run drives, and students apply with confidence.",
    icon: TrophyIcon,
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, rgb(0 0 0 / 0.07) 1px, transparent 0)",
              backgroundSize: "28px 28px",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_-10%,rgb(0_0_0/0.06),transparent)]"
          />

          <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-28">
            <div className="flex flex-col gap-7">
              <span className="inline-flex w-fit items-center gap-2 rounded-full border bg-background px-4 py-1.5 text-sm text-muted-foreground">
                <span className="size-2 rounded-full bg-foreground" />
                The placement platform for students, colleges & companies
              </span>

              <h1 className="max-w-3xl text-balance text-5xl font-semibold tracking-tight sm:text-6xl">
                Prepare smarter.
                <br />
                Hire better.
              </h1>

              <p className="max-w-2xl text-balance text-lg leading-relaxed text-muted-foreground">
                PLATO brings placement prep and recruitment into one place. Students get a real plan and
                practice that matters, colleges see who’s ready, and companies hire from verified talent.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row">
                {JOIN.map(({ href, label, icon: Icon, variant }) => (
                  <Button key={href} asChild size="lg" variant={variant} className="sm:w-auto">
                    <Link href={href}>
                      <Icon />
                      {label}
                    </Link>
                  </Button>
                ))}
              </div>

              <p className="text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
                  Log in
                </Link>
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <StatCard icon={TargetIcon} value="1 plan" label="A clear daily roadmap for every student" />
              <StatCard icon={VerifiedTick} value="Verified" label="Profiles backed by real academics & skills" />
              <StatCard icon={Building2Icon} value="Colleges" label="Track readiness across departments & years" />
              <StatCard icon={BriefcaseIcon} value="Companies" label="Hire from prepared, placement-ready talent" />
            </div>
          </div>
        </section>

        {/* What PLATO does */}
        <section className="border-b bg-muted/30">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-muted-foreground">What is PLATO?</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                One platform for the whole placement journey.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                Placements are messy — students don’t know what to prepare, colleges struggle to track
                readiness, and companies waste time filtering unprepared candidates. PLATO fixes that by
                connecting all three on a single, verified platform.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-xl border bg-background p-5">
                  <div className="flex size-10 items-center justify-center rounded-lg border bg-muted/40">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="mt-4 font-semibold">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Audiences / tie-up */}
        <section id="features" className="scroll-mt-20 border-b">
          <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-muted-foreground">Built for everyone in placements</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                Students prepare. Colleges guide. Companies hire.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                PLATO works when everyone’s on it. Colleges bring their students, students build verified
                proof of skill, and companies get direct access to talent that’s ready to work.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {AUDIENCES.map(({ title, description, icon: Icon, href, cta, points }) => (
                <Card key={title} className="flex flex-col">
                  <CardHeader>
                    <div className="flex size-11 items-center justify-center rounded-lg bg-foreground text-background">
                      <Icon className="size-5" />
                    </div>
                    <CardTitle className="mt-3 text-xl">{title}</CardTitle>
                    <CardDescription className="text-sm leading-relaxed">{description}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-6">
                    <ul className="flex flex-1 flex-col gap-3 text-sm">
                      {points.map((point) => (
                        <li key={point} className="flex gap-3">
                          <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-foreground" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                    <Button asChild variant="outline" className="w-full">
                      <Link href={href}>
                        {cta}
                        <ArrowRightIcon />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="border-b bg-muted/30">
          <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-muted-foreground">How it works</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                Simple to start. Built for real outcomes.
              </h2>
            </div>

            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {STEPS.map(({ title, text, icon: Icon }, i) => (
                <li key={title} className="flex gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full border bg-background text-sm font-semibold">
                    {i + 1}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <Icon className="size-4 text-muted-foreground" />
                      <h3 className="font-semibold">{title}</h3>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Partnership / larp */}
        <section className="border-b">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Colleges × Companies</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                Where campuses meet hiring teams.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                PLATO partners with colleges to prepare students for the real hiring bar — and gives
                companies a trusted channel to discover that talent. No noise, no inflated resumes. Just
                verified skills, clear readiness, and better placements.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild>
                  <Link href="/signup?role=org_staff">
                    <Building2Icon />
                    Bring your college
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/signup?role=company_staff">
                    <BriefcaseIcon />
                    Hire from PLATO
                  </Link>
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <MiniCard
                icon={UsersIcon}
                title="For placement cells"
                text="A live view of student readiness, skill gaps, and placement prep — all in one dashboard."
              />
              <MiniCard
                icon={MapIcon}
                title="For recruiters"
                text="Find job-ready candidates across partner colleges with verified data you can trust."
              />
              <MiniCard
                icon={SparklesIcon}
                title="Skill-first"
                text="Roadmaps, mock interviews, quizzes, and coding profiles that show real ability."
              />
              <MiniCard
                icon={TrophyIcon}
                title="Outcome-driven"
                text="Everything on PLATO is built around one goal: getting students placed."
              />
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-muted/30">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-5 px-4 py-20 text-center sm:px-6">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Ready to get placement-ready?
            </h2>
            <p className="max-w-xl text-muted-foreground">
              Join PLATO and turn preparation into real opportunities.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href="/signup?role=student">
                  <GraduationCapIcon />
                  Get started as a student
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login">Log in</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <Brand />
          <nav className="flex flex-wrap gap-4">
            <Link href="/signup" className="hover:text-foreground">Sign up</Link>
            <Link href="/login" className="hover:text-foreground">Log in</Link>
          </nav>
        </div>
        <Separator />
        <p className="mx-auto w-full max-w-6xl px-4 py-4 text-xs text-muted-foreground">
          © PLATO. Readiness scores and practice results help you prepare; they never guarantee selection.
        </p>
      </footer>
    </>
  );
}

function StatCard({ icon: Icon, value, label }: { icon: LucideIcon; value: string; label: string }) {
  return (
    <div className="rounded-xl border bg-background/80 p-5 backdrop-blur-sm">
      <Icon className="size-5 text-muted-foreground" />
      <p className="mt-3 text-lg font-semibold">{value}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{label}</p>
    </div>
  );
}

function MiniCard({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="rounded-xl border bg-background p-5">
      <Icon className="size-5" />
      <h3 className="mt-3 font-medium">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
    </div>
  );
}
