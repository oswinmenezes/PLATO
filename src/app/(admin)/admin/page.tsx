import { BriefcaseIcon, Building2Icon, FileTextIcon, GraduationCapIcon, UsersIcon, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { OrgMarketSection } from "@/components/market-insights";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePlatformAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { listCompanyRequests } from "@/modules/company/service";
import { countUsers } from "@/modules/identity/service";
import { getOrgMarketInsights } from "@/modules/insights/service";
import { listOrganizationRequests } from "@/modules/org/service";
import { listDocumentsForReview } from "@/modules/student/service";

export const metadata: Metadata = { title: "Admin · PLATO" };

export default async function AdminOverview() {
  // Pages render in parallel with layouts, so each page checks access too.
  await requirePlatformAdmin();
  const supabase = await createClient();
  const [orgs, companies, documents, users, market] = await Promise.all([
    listOrganizationRequests(supabase),
    listCompanyRequests(supabase),
    listDocumentsForReview(supabase),
    countUsers(supabase),
    getOrgMarketInsights("platform"),
  ]);
  const totals: { title: string; count: number | null; icon: LucideIcon }[] = [
    { title: "Total users", count: users, icon: UsersIcon },
    { title: "Colleges joined", count: orgs.filter((o) => o.status === "approved").length, icon: GraduationCapIcon },
  ];
  const cards: { title: string; count: number | null; icon: LucideIcon; href: string }[] = [
    { title: "College requests waiting", count: orgs.filter((o) => o.status === "pending").length, icon: Building2Icon, href: "/admin/verification?tab=orgs" },
    { title: "Company requests waiting", count: companies.filter((c) => c.status === "pending").length, icon: BriefcaseIcon, href: "/admin/verification?tab=companies" },
    { title: "Student documents waiting", count: documents.filter((d) => d.status === "pending").length, icon: FileTextIcon, href: "/admin/verification?tab=students" },
  ];

  return (
    <>
      <PageHeader title="Overview" description="Platform totals and what needs a decision right now." />
      <div className="grid gap-4 sm:grid-cols-2">
        {totals.map(({ title, count, icon: Icon }) => (
          <Card key={title}>
            <CardHeader>
              <CardDescription className="flex items-center gap-2">
                <Icon className="size-4" />
                {title}
              </CardDescription>
              <CardTitle className="text-3xl tabular-nums">{count ?? "–"}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(({ title, count, icon: Icon, href }) => (
          <Link key={title} href={href} className="rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">
            <Card className="h-full transition-colors hover:bg-muted/50">
              <CardHeader>
                <CardDescription className="flex items-center gap-2">
                  <Icon className="size-4" />
                  {title}
                </CardDescription>
                <CardTitle className="text-3xl tabular-nums">{count ?? "–"}</CardTitle>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>

      <OrgMarketSection data={market} />
    </>
  );
}
