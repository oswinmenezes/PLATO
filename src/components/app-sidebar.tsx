"use client";

import {
  AwardIcon,
  BriefcaseIcon,
  Building2Icon,
  CalendarDaysIcon,
  CalendarRangeIcon,
  LayoutDashboardIcon,
  RouteIcon,
  SendIcon,
  ShieldCheckIcon,
  TrophyIcon,
  UserCogIcon,
  UserRoundIcon,
  UsersRoundIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type * as React from "react";
import { NavMain } from "@/components/nav-main";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { GraduationCapIcon } from "lucide-react";
import type { AccountType } from "@/modules/identity/types";

export type NavItem = { title: string; url: string; icon: LucideIcon; exact?: boolean };

/** Sidebar entries per dashboard. Items are added as each phase ships. */
const NAV: Record<AccountType, { label: string; items: NavItem[] }> = {
  student: {
    label: "Student",
    items: [
      { title: "Dashboard", url: "/student", icon: LayoutDashboardIcon, exact: true },
      { title: "Roadmap", url: "/student/roadmap", icon: RouteIcon },
      { title: "Jobs", url: "/student/jobs", icon: BriefcaseIcon },
      { title: "My applications", url: "/student/applications", icon: SendIcon },
      { title: "Events", url: "/student/events", icon: CalendarDaysIcon },
      { title: "Calendar", url: "/student/calendar", icon: CalendarRangeIcon },
      { title: "Badges", url: "/student/badges", icon: AwardIcon },
      { title: "Leaderboard", url: "/student/leaderboard", icon: TrophyIcon },
      { title: "My profile", url: "/student/profile", icon: UserRoundIcon },
    ],
  },
  org_staff: {
    label: "Organization",
    items: [
      { title: "Dashboard", url: "/org", icon: Building2Icon, exact: true },
      { title: "Students", url: "/org/students", icon: UsersRoundIcon },
      { title: "Staff", url: "/org/staff", icon: UserCogIcon },
    ],
  },
  company_staff: {
    label: "Company",
    items: [
      { title: "Dashboard", url: "/company", icon: LayoutDashboardIcon, exact: true },
      { title: "Jobs", url: "/company/jobs", icon: BriefcaseIcon },
    ],
  },
  platform_admin: {
    label: "Plato admin",
    items: [
      { title: "Overview", url: "/admin", icon: LayoutDashboardIcon, exact: true },
      { title: "Verification", url: "/admin/verification", icon: ShieldCheckIcon },
      { title: "Events", url: "/admin/events", icon: CalendarDaysIcon },
    ],
  },
};

export function AppSidebar({
  accountType,
  ...props
}: { accountType: AccountType } & React.ComponentProps<typeof Sidebar>) {
  const nav = NAV[accountType];
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="PLATO">
              <Link href={nav.items[0].url}>
                <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <GraduationCapIcon className="size-4" />
                </span>
                <span className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">PLATO</span>
                  <span className="truncate text-xs text-muted-foreground">{nav.label}</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={nav.items} />
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
