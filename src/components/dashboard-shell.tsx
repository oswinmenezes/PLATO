import { BellIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { NavUser } from "@/components/nav-user";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import type { Viewer } from "@/modules/identity/types";

/**
 * Every dashboard: collapsible sidebar (sheet on mobile) + slim header with
 * the sidebar trigger, notifications and profile menu. No top navbar.
 */
export function DashboardShell({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar accountType={viewer.accountType} />
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-vertical:h-4 data-vertical:self-auto" />
          <div className="ml-auto flex items-center gap-1">
            {/* Notifications arrive in Phase 3. */}
            <Button variant="ghost" size="icon" aria-label="Notifications" disabled>
              <BellIcon />
            </Button>
            <ThemeToggle />
            <NavUser name={viewer.displayName ?? viewer.email ?? "Account"} email={viewer.email} />
          </div>
        </header>
        <div className="flex flex-1 flex-col gap-6 p-4 sm:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="flex min-h-svh" aria-busy="true">
      <div className="hidden w-64 border-r p-4 md:block">
        <Skeleton className="h-10 w-full" />
      </div>
      <div className="flex flex-1 flex-col gap-4 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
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
