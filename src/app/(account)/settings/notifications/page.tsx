import { InfoIcon } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/dashboard-shell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIES_FOR, NOTIFICATION_CATEGORIES } from "@/modules/notifications/categories";
import { emailConfigured } from "@/modules/notifications/email";
import { getPreferences } from "@/modules/notifications/service";
import { PreferencesForm } from "./preferences-form";

export const metadata: Metadata = { title: "Notification settings · PLATO" };

export default async function NotificationSettingsPage() {
  const viewer = await requireUser();
  const prefs = await getPreferences(await createClient(), viewer.userId);
  const allowed = CATEGORIES_FOR[viewer.accountType];
  const rows = NOTIFICATION_CATEGORIES.filter((c) => allowed.includes(c.key)).map((c) => ({
    category: c.key,
    label: c.label,
    description: c.description,
    inApp: prefs.get(c.key)?.inApp ?? true,
    email: prefs.get(c.key)?.email ?? false,
  }));
  const emailOn = emailConfigured();

  return (
    <>
      <PageHeader title="Notification settings" description="Choose what you hear about and where. In-app is on by default." />
      {!emailOn && (
        <Alert>
          <InfoIcon />
          <AlertDescription>Email notifications aren&apos;t available yet. You&apos;ll get everything in the app.</AlertDescription>
        </Alert>
      )}
      <PreferencesForm rows={rows} emailAvailable={emailOn} />
    </>
  );
}
