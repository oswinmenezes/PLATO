import { SettingsIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getInbox } from "@/modules/notifications/service";
import { NotificationList } from "./notification-list";

export const metadata: Metadata = { title: "Notifications · PLATO" };

export default async function NotificationsPage() {
  const viewer = await requireUser();
  const inbox = await getInbox(await createClient(), viewer.userId, 100);
  return (
    <>
      <PageHeader
        title="Notifications"
        description="Updates about your applications, verification and events."
        actions={
          <Button asChild variant="outline">
            <Link href="/settings/notifications">
              <SettingsIcon />
              Settings
            </Link>
          </Button>
        }
      />
      <NotificationList items={inbox.items} unread={inbox.unread} now={requestNow()} />
    </>
  );
}

function requestNow() {
  return Date.now();
}
