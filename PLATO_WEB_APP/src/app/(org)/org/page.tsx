import { CalendarDaysIcon, ClockIcon, ShieldOffIcon, UploadIcon, UserPlusIcon, UsersIcon, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { VerifiedTick } from "@/components/status-badge";
import { OrgInterviewSection, OrgMarketSection, OrgPlacementSection } from "@/components/market-insights";
import { AssessmentAnalyticsSection, HighRankersSection, ReadinessSection, ReportDownloadButton, SkillGapSection } from "@/components/talent-insights";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireOrgStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { listManagedEvents } from "@/modules/events/service";
import { eventPhase } from "@/modules/events/state";
import { getAssessmentInsights, getOrgInterviewInsights, getOrgMarketInsights, getOrgPlacementInsights, getPlatoRankInsights, getReadinessInsights, getRoleSkillGaps } from "@/modules/insights/service";
import { getMyOrganization, getRoster, getStaff } from "@/modules/org/service";

export const metadata: Metadata = { title: "Organization dashboard · PLATO" };

export default async function OrgDashboard() {
  const viewer = await requireOrgStaff();
  const isRegistrar = viewer.org!.role === "registrar";
  const supabase = await createClient();
  const [org, roster, staff, market, interviews, placements, ranks, skillGaps, readiness, assessment, events] = await Promise.all([
    getMyOrganization(supabase, viewer.userId),
    getRoster(supabase, viewer.org!.id, isRegistrar),
    getStaff(supabase, viewer.org!.id),
    getOrgMarketInsights(viewer.org!.id),
    getOrgInterviewInsights(viewer.org!.id),
    getOrgPlacementInsights(viewer.org!.id),
    getPlatoRankInsights(viewer.org!.id),
    getRoleSkillGaps(viewer.org!.id),
    getReadinessInsights(viewer.org!.id),
    getAssessmentInsights(viewer.org!.id),
    listManagedEvents(supabase),
  ]);
  const joined = roster.filter((r) => r.linked);
  const active = joined.filter((r) => r.affiliation?.status === "active").length;
  const waiting = roster.filter((r) => !r.linked && r.codeState === "waiting").length;
  const attention = roster.filter((r) => !r.linked && !["waiting", "hidden"].includes(r.codeState)).length;
  const stats: { label: string; value: number; icon: LucideIcon; hint: string }[] = [
    { label: "Students on record", value: roster.length, icon: UsersIcon, hint: "From your imports" },
    { label: "Joined and verified", value: joined.length, icon: VerifiedTick, hint: `${active} currently studying` },
    { label: "Waiting to join", value: waiting, icon: ClockIcon, hint: "Code sent, not used yet" },
    ...(isRegistrar ? [{ label: "Need a new code", value: attention, icon: ShieldOffIcon, hint: "Expired, revoked or no code" }] : []),
  ];

  return (
    <div id="org-dashboard-report" className="flex flex-col gap-8">
      <PageHeader
        title={org?.name ?? "Your college"}
        description={isRegistrar ? "Registrar dashboard" : "Placement officer dashboard"}
        actions={
          <div className="flex flex-wrap gap-2">
            <ReportDownloadButton targetId="org-dashboard-report" label="Download PDF report" />
            {isRegistrar ? (
              <>
                <Button asChild>
                  <Link href="/org/students/import">
                    <UploadIcon />
                    Import students
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/org/staff">
                    <UserPlusIcon />
                    Invite staff
                  </Link>
                </Button>
              </>
            ) : null}
          </div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, hint }) => (
          <Card key={label}>
            <CardHeader>
              <CardDescription className="flex items-center gap-2">
                <Icon className="size-4" />
                {label}
              </CardDescription>
              <CardTitle className="text-3xl tabular-nums">{value}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">{hint}</CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Team</CardTitle>
            <CardDescription>
              {staff.members.length} staff member{staff.members.length === 1 ? "" : "s"}
              {staff.invites.length > 0 && ` · ${staff.invites.length} pending invite${staff.invites.length === 1 ? "" : "s"}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href="/org/staff">Manage staff</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-2">
              <CalendarDaysIcon className="size-4" />
              Events & assessments
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">{events.length}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              {events.length === 0
                ? "No events organized yet. Events you organize will show participants, leaderboard, and analytics."
                : `${events.filter((e) => eventPhase(e) === "live").length} live now · ${events.filter((e) => eventPhase(e) === "registration_open").length} open for registration`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm">
                <Link href="/org/events/new">Create event</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/org/events">Manage events</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <HighRankersSection data={ranks} />
      <OrgPlacementSection data={placements} />
      <OrgMarketSection data={market} />
      <SkillGapSection roles={skillGaps} />
      <ReadinessSection data={readiness} />
      <OrgInterviewSection data={interviews} />
      <AssessmentAnalyticsSection
        data={assessment}
        title="Assessment performance (your organized assessments)"
        description="How your students performed across assessments and events organized by your organization (sample/illustrative)."
      />
    </div>
  );
}
