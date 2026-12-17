import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { requireRegistrar } from "@/lib/auth/guards";
import { emailConfigured } from "@/modules/notifications/email";
import { ImportRoster } from "./import-roster";

export const metadata: Metadata = { title: "Import students · PLATO" };

export default async function ImportPage() {
  await requireRegistrar();
  return (
    <>
      <Button asChild variant="ghost" size="sm" className="w-fit">
        <Link href="/org/students">
          <ArrowLeftIcon />
          Students
        </Link>
      </Button>
      <PageHeader title="Import students" description="Upload your student list. Each student gets a one-time join code." />
      <ImportRoster emailEnabled={emailConfigured()} sampleEmails={sampleEmails()} />
    </>
  );
}

/** Local testing aid: SAMPLE_STUDENT_EMAILS (comma-separated) fills the template's emails. */
function sampleEmails(): string[] {
  return (process.env.SAMPLE_STUDENT_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim())
    .filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))
    .slice(0, 50);
}
