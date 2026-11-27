import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { requireOrgStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getStaff } from "@/modules/org/service";
import { StaffManager } from "./staff-manager";

export const metadata: Metadata = { title: "Staff · PLATO" };

export default async function StaffPage() {
  const viewer = await requireOrgStaff();
  const { members, invites } = await getStaff(await createClient(), viewer.org!.id);
  return (
    <>
      <PageHeader title="Staff" description="Your college's placement team." />
      <StaffManager members={members} invites={invites} me={viewer.userId} isRegistrar={viewer.org!.role === "registrar"} tz={viewer.timezone} />
    </>
  );
}
