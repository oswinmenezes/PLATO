import { ClockIcon, ShieldOffIcon, UploadIcon, UserPlusIcon, UsersIcon, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { VerifiedTick } from "@/components/status-badge";
import { OrgInterviewSection, OrgMarketSection, OrgPlacementSection } from "@/components/market-insights";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireOrgStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getOrgInterviewInsights, getOrgMarketInsights, getOrgPlacementInsights } from "@/modules/insights/service";
import { getMyOrganization, getRoster, getStaff } from "@/modules/org/service";

export const metadata: Metadata = { title: "Organization dashboard · PLATO" };

export default async function OrgDashboard() {
  const viewer = await requireOrgStaff();
  const isRegistrar = viewer.org!.role === "registrar";
  const supabase = await createClient();
  const [org, roster, staff, market, interviews, placements] = await Promise.all([
    getMyOrganization(supabase, viewer.userId),
    getRoster(supabase, viewer.org!.id, isRegistrar),
    getStaff(supabase, viewer.org!.id),
    getOrgMarketInsights(viewer.org!.id),
    getOrgInterviewInsights(viewer.org!.id),
    getOrgPlacementInsights(viewer.org!.id),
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
    <>
      <PageHeader
        title={org?.name ?? "Your college"}
        description={isRegistrar ? "Registrar dashboard" : "Placement officer dashboard"}
        actions={
          isRegistrar ? (
            <div className="flex gap-2">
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
            </div>
          ) : undefined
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
      <OrgPlacementSection data={placements} />
      <OrgMarketSection data={market} />
      <OrgInterviewSection data={interviews} />
    </>
  );
}
