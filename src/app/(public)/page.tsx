import {
  BarChart3Icon,
  BriefcaseIcon,
  Building2Icon,
  CalendarCheckIcon,
  FlameIcon,
  GraduationCapIcon,
  type LucideIcon,
  MapIcon,
  MessagesSquareIcon,
  RouteIcon,
  ShieldCheckIcon,
  TrophyIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const JOIN = [
  { href: "/signup?role=student", label: "I'm a student", icon: GraduationCapIcon, variant: "default" },
  { href: "/signup?role=org_staff", label: "I'm an organization", icon: Building2Icon, variant: "outline" },
  { href: "/signup?role=company_staff", label: "I'm a company", icon: BriefcaseIcon, variant: "outline" },
] as const;

const AUDIENCES: {
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
  cta: string;
  features: { icon: LucideIcon; text: string }[];
}[] = [
  {
    title: "Students",
    description: "Know what to study today, practise it, and apply with a verified profile.",
    icon: GraduationCapIcon,
    href: "/signup?role=student",
    cta: "Join as a student",
    features: [
      { icon: RouteIcon, text: "A career roadmap and a daily study plan you can see and change" },
      { icon: MessagesSquareIcon, text: "Mock interviews with clearly labelled AI feedback" },
      { icon: TrophyIcon, text: "Aptitude quizzes, weekly contests and leaderboards" },
      { icon: FlameIcon, text: "XP and streaks earned only from real practice" },
    ],
  },
  {
    title: "Organizations",
    description: "Bring your students on board and see who needs help before placement season.",
    icon: Building2Icon,
    href: "/signup?role=org_staff",
    cta: "Register your organization",
    features: [
      { icon: UsersIcon, text: "Onboard students in bulk with one-time join codes" },
      { icon: ShieldCheckIcon, text: "Verify academic records once, used everywhere" },
      { icon: BarChart3Icon, text: "Readiness analytics by department and year" },
      { icon: CalendarCheckIcon, text: "Run college contests, assessments and drives" },
    ],
  },
  {
    title: "Companies",
    description: "Reach prepared, verified candidates and decide where to hire from.",
    icon: BriefcaseIcon,
    href: "/signup?role=company_staff",
    cta: "Register your company",
    features: [
      { icon: ShieldCheckIcon, text: "Eligibility checked against verified academics" },
      { icon: BriefcaseIcon, text: "Post jobs and move applicants through your pipeline" },
      { icon: UsersIcon, text: "See only candidates who consented to share with you" },
      { icon: MapIcon, text: "An anonymous talent map of participating colleges" },
    ],
  },
];

const STEPS: { title: string; text: string; icon: LucideIcon }[] = [
  {
    title: "Join",
    text: "Sign up as a student, organization or company. Organizations and companies then send a short request.",
    icon: UserPlusIcon,
  },
  {
    title: "Get verified",
    text: "Plato checks every organization and company. Students are verified by their college or by documents.",
    icon: ShieldCheckIcon,
  },
  {
    title: "Prepare and recruit",
    text: "Students follow their plan and practise. Colleges track readiness. Companies hire from verified talent.",
    icon: TrophyIcon,
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto flex w-full max-w-6xl flex-col items-center gap-6 px-4 py-16 text-center sm:py-24">
          <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">
            Placement preparation and recruitment, in one place
          </span>
          <h1 className="max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl">
            Prepare with a plan. Get verified. Get hired.
          </h1>
          <p className="max-w-2xl text-balance text-muted-foreground sm:text-lg">
            PLATO connects students, organizations and companies. Students get a daily study plan and
            practice that counts, colleges see who is ready, and companies recruit from verified
            profiles.
          </p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            {JOIN.map(({ href, label, icon: Icon, variant }) => (
              <Button key={href} asChild size="lg" variant={variant} className="w-full sm:w-auto">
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
        </section>

        {/* Features by audience */}
        <section className="border-t bg-muted/40">
          <div className="mx-auto w-full max-w-6xl px-4 py-16">
            <h2 className="text-2xl font-semibold tracking-tight">Built for everyone in placements</h2>
            <p className="mt-2 text-muted-foreground">One platform, three views.</p>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {AUDIENCES.map(({ title, description, icon: Icon, href, cta, features }) => (
                <Card key={title} className="flex flex-col">
                  <CardHeader>
                    <span className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="size-5" />
                    </span>
                    <CardTitle>{title}</CardTitle>
                    <CardDescription>{description}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-6">
                    <ul className="flex flex-1 flex-col gap-3 text-sm">
                      {features.map(({ icon: FIcon, text }) => (
                        <li key={text} className="flex gap-3">
                          <FIcon className="mt-0.5 size-4 shrink-0 text-primary" />
                          <span>{text}</span>
                        </li>
                      ))}
                    </ul>
                    <Button asChild variant="outline" className="w-full">
                      <Link href={href}>{cta}</Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto w-full max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ title, text, icon: Icon }, i) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Icon className="size-5" />
                </span>
                <div>
                  <p className="text-sm text-muted-foreground">Step {i + 1}</p>
                  <h3 className="font-medium">{title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ol>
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
          © PLATO. Readiness scores and practice results help you prepare;
          they never guarantee selection.
        </p>
      </footer>
    </>
  );
}
