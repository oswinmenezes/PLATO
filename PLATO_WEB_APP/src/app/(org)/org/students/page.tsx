import { UploadIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { requireOrgStaff } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getRoster } from "@/modules/org/service";
import { RosterTable } from "./roster-table";

export const metadata: Metadata = { title: "Students · PLATO" };

export default async function StudentsPage() {
  const viewer = await requireOrgStaff();
  const isRegistrar = viewer.org!.role === "registrar";
  const roster = await getRoster(await createClient(), viewer.org!.id, isRegistrar);
  return (
    <>
      <PageHeader
        title="Students"
        description={
          isRegistrar
            ? "Your college's records. Students join with a one-time code and are verified by you."
            : "Your college's records (read-only for placement officers)."
        }
        actions={
          isRegistrar ? (
            <Button asChild>
              <Link href="/org/students/import">
                <UploadIcon />
                Import CSV
              </Link>
            </Button>
          ) : undefined
        }
      />
      <RosterTable entries={roster} isRegistrar={isRegistrar} tz={viewer.timezone} />
    </>
  );
}
