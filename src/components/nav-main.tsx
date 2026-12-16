"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/components/app-sidebar";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

export function NavMain({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="px-3 text-[0.7rem] font-semibold tracking-[0.14em] uppercase">
        Menu
      </SidebarGroupLabel>
      <SidebarMenu>
        {items.map(({ title, url, icon: Icon, exact }, i) => {
          const active = exact ? pathname === url : pathname === url || pathname.startsWith(`${url}/`);
          return (
            <SidebarMenuItem
              key={url}
              className="animate-in fade-in slide-in-from-left-2 fill-mode-both duration-300"
              style={{ animationDelay: `${i * 35}ms` }}
            >
              <SidebarMenuButton asChild isActive={active} tooltip={title}>
                <Link
                  href={url}
                  aria-current={active ? "page" : undefined}
                  onClick={() => isMobile && setOpenMobile(false)}
                >
                  <Icon />
                  <span>{title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
