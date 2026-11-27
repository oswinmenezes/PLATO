import { Building2Icon, ClockIcon, FileTextIcon, LockIcon } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { StatusBadge, UnverifiedBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { requireStudent } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { DOCUMENT_TYPES } from "@/modules/student/schemas";
import { getLeaderboardVisibility } from "@/modules/gamification/service";
import { getStudentOverview, type StudentOverview } from "@/modules/student/service";
import { AcademicsForm } from "./academics-form";
import { AcademicsSummary } from "./academics-summary";
import { DetailsForm } from "./details-form";
import { DocumentUpload } from "./document-upload";
import { ResumeUpload } from "../../_components/resume-upload";
import { JoinCodeForm } from "./join-code-form";
import { LeaderboardPrivacy } from "./leaderboard-privacy";
import { getCodingProfiles } from "@/modules/student/coding-profiles";
import { CodingProfiles } from "./coding-profiles";
import { TargetsCard } from "./targets-card";

export const metadata: Metadata = { title: "My profile · PLATO" };

export default async function ProfilePage() {
  const viewer = await requireStudent();
  const supabase = await createClient();
  const [overview, onBoards, coding] = await Promise.all([
    getStudentOverview(supabase, viewer.userId),
    getLeaderboardVisibility(supabase, viewer.userId),
    getCodingProfiles(supabase, viewer.userId),
  ]);

  return (
    <>
      <PageHeader
        title="My profile"
        description="Your details are editable. Academic records are locked once verified."
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle>Academics</CardTitle>
              <VerificationBadge overview={overview} />
            </div>
            <CardDescription>
              Verified academics decide which jobs you can apply to. Only your college&apos;s
              registrar or a Plato admin can verify them.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AcademicsSection overview={overview} userId={viewer.userId} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
            <CardDescription>You can change these any time.</CardDescription>
          </CardHeader>
          <CardContent>
            <DetailsForm overview={overview} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Coding profiles</CardTitle>
            <CardDescription>
              Link LeetCode and GitHub. We check the account is yours with a code in your bio, then show your stats. Verified
              profiles can later count as evidence for Plato recommendations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CodingProfiles profiles={coding} tz={viewer.timezone} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Resume</CardTitle>
            <CardDescription>
              Used when you apply. Companies see it only for jobs you apply to.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResumeUpload userId={viewer.userId} currentPath={overview.details.resumePath} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Privacy</CardTitle>
          </CardHeader>
          <CardContent>
            <LeaderboardPrivacy initial={onBoards} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Target companies</CardTitle>
            <CardDescription>Where you want to get placed. Your plan and practice use this.</CardDescription>
          </CardHeader>
          <CardContent>
            <TargetsCard targets={overview.targets} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function VerificationBadge({ overview }: { overview: StudentOverview }) {
  const a = overview.academics;
  if (!a) return <UnverifiedBadge label="No academic record yet" />;
  if (a.status === "verified") {
    return (
      <StatusBadge
        status="approved"
        label={
          a.verified_by_type === "registrar"
            ? `Verified by ${overview.college?.name ?? "your college"}`
            : "Verified by Plato (documents)"
        }
      />
    );
  }
  if (a.status === "pending") return <StatusBadge status="pending" label="Under review by Plato" />;
  return <UnverifiedBadge label="Self-reported, not verified yet" />;
}

function AcademicsSection({ overview, userId }: { overview: StudentOverview; userId: string }) {
  const a = overview.academics;
  const doc = overview.latestDocument;
  const docLabel = DOCUMENT_TYPES.find((d) => d.value === doc?.docType)?.label ?? "Document";

  // College-verified record: fully locked.
  if (a && a.organization_id) {
    return (
      <div className="flex flex-col gap-4">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Building2Icon className="size-4" />
          {overview.college?.name ?? "Your college"}
        </p>
        <AcademicsSummary academics={a} />
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LockIcon className="size-4" />
          To correct anything, contact your college&apos;s placement cell.
        </p>
      </div>
    );
  }

  // No record yet: two ways to get verified.
  if (!a) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_auto_1fr]">
        <section className="flex flex-col gap-3">
          <h3 className="font-medium">My college uses PLATO</h3>
          <p className="text-sm text-muted-foreground">
            Enter the one-time join code your college emailed you. Your academics are verified
            instantly by your registrar.
          </p>
          <JoinCodeForm />
        </section>
        <Separator orientation="vertical" className="hidden lg:block" />
        <Separator className="lg:hidden" />
        <section className="flex flex-col gap-3">
          <h3 className="font-medium">Studying independently</h3>
          <p className="text-sm text-muted-foreground">
            College not on PLATO yet? Add your details and upload a document; a Plato admin will
            verify them.
          </p>
          <AcademicsForm academics={null} />
        </section>
      </div>
    );
  }

  // Independent record.
  return (
    <div className="flex flex-col gap-6">
      {a.status === "self_reported" && (
        <>
          {doc?.status === "rejected" && (
            <Alert variant="destructive">
              <FileTextIcon />
              <AlertTitle>Your last document was not accepted</AlertTitle>
              <AlertDescription>{doc.rejectionReason ?? "Please upload a clearer document."}</AlertDescription>
            </Alert>
          )}
          <section className="flex flex-col gap-3">
            <h3 className="font-medium">1. Your academic details</h3>
            <AcademicsForm academics={a} />
          </section>
          <Separator />
          <section className="flex flex-col gap-3">
            <h3 className="font-medium">2. Upload a document to verify them</h3>
            <p className="text-sm text-muted-foreground">
              Your details lock while a Plato admin reviews the document.
            </p>
            <DocumentUpload userId={userId} />
          </section>
        </>
      )}

      {a.status === "pending" && (
        <>
          <Alert>
            <ClockIcon />
            <AlertTitle>Under review</AlertTitle>
            <AlertDescription>
              {docLabel} submitted. A Plato admin will verify your details; you&apos;ll see the
              result here.
            </AlertDescription>
          </Alert>
          <AcademicsSummary academics={a} />
        </>
      )}

      {a.status === "verified" && <AcademicsSummary academics={a} />}

      {a.status !== "pending" && (
        <>
          <Separator />
          <section className="flex flex-col gap-3">
            <h3 className="font-medium">Joined a college on PLATO?</h3>
            <p className="text-sm text-muted-foreground">
              Use your college&apos;s join code. Its record will replace this one, and your XP and
              history stay with you.
            </p>
            <JoinCodeForm compact />
          </section>
        </>
      )}
    </div>
  );
}
