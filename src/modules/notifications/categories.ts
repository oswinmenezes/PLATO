import type { AccountType } from "@/modules/identity/types";

export const NOTIFICATION_CATEGORIES = [
  { key: "applications", label: "Applications", description: "Status changes and new applicants" },
  { key: "verification", label: "Verification", description: "Approvals, rejections and document reviews" },
  { key: "events", label: "Events", description: "Reminders, results and cancellations" },
  { key: "deadlines", label: "Deadlines", description: "Jobs you are eligible for that close soon" },
  { key: "invites", label: "Invites", description: "Invitations to join a college or company" },
  { key: "planner", label: "Study planner", description: "Changes to your study plan" },
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]["key"];

/** Which categories make sense for each kind of account. */
export const CATEGORIES_FOR: Record<AccountType, NotificationCategory[]> = {
  student: ["applications", "verification", "events", "deadlines", "planner"],
  org_staff: ["verification", "invites"],
  company_staff: ["applications", "verification", "invites"],
  platform_admin: ["verification"],
};
