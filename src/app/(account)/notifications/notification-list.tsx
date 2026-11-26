"use client";

import { BellOffIcon, CheckCheckIcon } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { cn } from "cn";
import { timeAgo } from "@/components/notification-bell";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { NOTIFICATION_CATEGORIES } from "@/modules/notifications/categories";
import type { InboxItem } from "@/modules/notifications/service";
import { markReadAction } from "./actions";

const label = (k: string) => NOTIFICATION_CATEGORIES.find((c) => c.key === k)?.label ?? k;

export function NotificationList({ items, unread, now }: { items: InboxItem[]; unread: number; now: number }) {
  const [pending, start] = useTransition();
  if (items.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BellOffIcon />
          </EmptyMedia>
          <EmptyTitle>No notifications yet</EmptyTitle>
          <EmptyDescription>Application updates, verification results and reminders will show up here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {unread > 0 && (
        <Button variant="outline" size="sm" className="w-fit self-end" disabled={pending} onClick={() => start(() => void markReadAction("all"))}>
          <CheckCheckIcon />
          Mark all {unread} as read
        </Button>
      )}
      <ul className="flex flex-col divide-y rounded-xl border bg-card">
        {items.map((n) => {
          const body = (
            <>
              <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")} aria-label={n.read ? undefined : "Unread"} />
              <span className="min-w-0 flex-1">
                <span className={cn("block", !n.read && "font-medium")}>{n.title}</span>
                {n.body && <span className="block text-sm text-muted-foreground">{n.body}</span>}
                <span className="block text-xs text-muted-foreground">
                  {label(n.category)} · {timeAgo(n.createdAt, now)}
                </span>
              </span>
            </>
          );
          return (
            <li key={n.id}>
              {n.link ? (
                <Link
                  href={n.link}
                  onClick={() => !n.read && start(() => void markReadAction([n.id]))}
                  className="flex gap-3 p-3 hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex gap-3 p-3">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
