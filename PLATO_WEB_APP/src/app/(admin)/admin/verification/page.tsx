import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { requirePlatformAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { listCompanyRequests } from "@/modules/company/service";
import { listOrganizationRequests } from "@/modules/org/service";
import { listDocumentsForReview } from "@/modules/student/service";
import { VerificationQueue, type QueueItem } from "./verification-queue";

export const metadata: Metadata = { title: "Verification · PLATO" };

export default async function VerificationPage({ searchParams }: PageProps<"/admin/verification">) {
  await requirePlatformAdmin();
  const { tab } = await searchParams;
  const supabase = await createClient();
  const [orgs, companies, documents] = await Promise.all([
    listOrganizationRequests(supabase),
    listCompanyRequests(supabase),
    listDocumentsForReview(supabase),
  ]);

  const orgItems: QueueItem[] = orgs.map((o) => ({
    id: o.id,
    name: o.name,
    status: o.status,
    submittedAt: o.created_at,
    updatedAt: o.updated_at,
    rejectionReason: o.rejection_reason,
    details: [
      ["Official email", o.official_email],
      ["Website", o.registration.website],
      ["Affiliated university", o.registration.university],
      ["AISHE code", o.registration.aishe_code],
      ["Location", [o.registration.city, o.registration.state].filter(Boolean).join(", ")],
      ["Contact", [o.contact.name, o.contact.designation].filter(Boolean).join(", ")],
      ["Phone", o.contact.phone],
    ],
  }));
  const companyItems: QueueItem[] = companies.map((c) => ({
    id: c.id,
    name: c.name,
    status: c.status,
    submittedAt: c.created_at,
    updatedAt: c.updated_at,
    rejectionReason: c.rejection_reason,
    details: [
      ["Official email", c.official_email],
      ["Email domain", c.email_domain],
      ["Website", c.website],
      ["CIN", c.registration.cin],
      ["GSTIN", c.registration.gstin],
      ["Location", [c.registration.city, c.registration.state].filter(Boolean).join(", ")],
      ["Contact", [c.contact.name, c.contact.designation].filter(Boolean).join(", ")],
      ["Phone", c.contact.phone],
    ],
  }));

  const initialTab = tab === "companies" || tab === "students" ? tab : "orgs";
  return (
    <>
      <PageHeader
        title="Verification queue"
        description="Approve or reject requests. Every decision is recorded in the audit log."
      />
      <VerificationQueue orgs={orgItems} companies={companyItems} documents={documents} initialTab={initialTab} />
    </>
  );
}
