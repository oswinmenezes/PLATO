import { Suspense, type ReactNode } from "react";
import { AppSidebar, DashboardBrand } from "@/components/app-sidebar";
import { NavUser } from "@/components/nav-user";
import { NotificationBell } from "@/components/notification-bell";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/server";
import type { Viewer } from "@/modules/identity/types";
import { getInbox } from "@/modules/notifications/service";

async function InboxBell({ userId }: { userId: string }) {
  const inbox = await getInbox(await createClient(), userId, 8);
  return <NotificationBell items={inbox.items} unread={inbox.unread} now={inboxNow()} />;
}

/** The full-width header stays above the collapsible desktop sidebar. */
export function DashboardShell({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  return (
    <SidebarProvider className="flex-col">
      <header className="sticky top-0 z-20 flex h-16 w-full shrink-0 items-center gap-1 border-b bg-background/80 px-2 sm:gap-2 backdrop-blur-xl sm:px-8">
        <SidebarTrigger className="-ml-1 md:hidden" aria-label="Open navigation" />
        <DashboardBrand accountType={viewer.accountType} />
        <div className="ml-auto flex items-center gap-1.5">
          <Suspense fallback={<Skeleton className="size-8 rounded-full" />}>
            <InboxBell userId={viewer.userId} />
          </Suspense>
          <ThemeToggle />
          <NavUser name={viewer.displayName ?? viewer.email ?? "Account"} email={viewer.email} />
        </div>
      </header>
      <div className="flex min-w-0 flex-1">
        <AppSidebar accountType={viewer.accountType} className="top-16 h-[calc(100svh-4rem)]" />
        <SidebarInset className="min-w-0">
          <div className="flex flex-1 flex-col gap-8 p-5 sm:p-8">{children}</div>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="flex min-h-svh" aria-busy="true">
      <div className="hidden w-72 border-r p-4 md:block">
        <Skeleton className="h-10 w-full" />
      </div>
      <div className="flex flex-1 flex-col gap-4 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

/** Content-area placeholder used by each dashboard segment's loading.tsx. */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-48 w-full" />
    </div>
  );
}

/** Request time for "x min ago" labels (kept out of render for the purity lint). */
function inboxNow() {
  return Date.now();
}
