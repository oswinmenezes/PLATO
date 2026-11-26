import { z } from "zod";

/** Account types a person can pick for themselves. Never platform_admin. */
export const SELF_SERVICE_ACCOUNT_TYPES = ["student", "org_staff", "company_staff"] as const;
export type SelfServiceAccountType = (typeof SELF_SERVICE_ACCOUNT_TYPES)[number];

export const ACCOUNT_TYPE_LABELS: Record<SelfServiceAccountType, string> = {
  student: "Student",
  org_staff: "College",
  company_staff: "Company",
};

const email = z.email("Enter a valid email address.").trim().toLowerCase().max(254);

export const signUpSchema = z.object({
  accountType: z.enum(SELF_SERVICE_ACCOUNT_TYPES, "Choose who you are joining as."),
  displayName: z
    .string()
    .trim()
    .min(2, "Enter your name (at least 2 characters).")
    .max(80, "Name is too long."),
  email,
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(72, "Use at most 72 characters."),
  timezone: z.string().max(64).optional(),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(72),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const chooseRoleSchema = z.object({
  accountType: z.enum(SELF_SERVICE_ACCOUNT_TYPES, "Choose who you are joining as."),
});

/** Only allow same-site relative paths as post-login targets. */
export function safeNextPath(next: unknown): string | null {
  if (typeof next !== "string") return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}
