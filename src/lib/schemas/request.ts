import { z } from "zod";
import { INDIAN_STATES } from "@/lib/india";

/** Building blocks shared by the college and company verification requests. */

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .transform((v) => (v === "" ? undefined : v))
    .optional();

export const optionalUrl = z
  .string()
  .trim()
  .max(2048)
  .transform((v) => (v === "" ? undefined : v))
  .optional()
  .refine((v) => v === undefined || /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v), {
    message: "Enter a full URL starting with https://",
  });

export const contactPersonSchema = z.object({
  name: z.string().trim().min(2, "Enter the contact person's name.").max(120),
  designation: z.string().trim().min(2, "Enter their designation.").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9\s-]{7,16}$/, "Enter a valid phone number."),
});
export type ContactPerson = z.infer<typeof contactPersonSchema>;

export const locationSchema = z.object({
  city: z.string().trim().min(2, "Enter the city.").max(120),
  state: z.enum(INDIAN_STATES, "Choose a state."),
});

export const officialEmail = z
  .email("Enter a valid official email address.")
  .trim()
  .toLowerCase()
  .max(254);

/** Reads `contact.name` style keys from FormData into nested objects. */
export function formDataToNested(formData: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("$ACTION") || typeof value !== "string") continue;
    const parts = key.split(".");
    let node = out as Record<string, unknown>;
    for (let i = 0; i < parts.length - 1; i++) {
      node[parts[i]] = (node[parts[i]] as Record<string, unknown>) ?? {};
      node = node[parts[i]] as Record<string, unknown>;
    }
    node[parts[parts.length - 1]] = value;
  }
  return out;
}

/** zod issues -> { "contact.name": "message" } for inline field errors. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export const decisionSchema = z
  .object({
    id: z.guid(),
    decision: z.enum(["approved", "rejected"]),
    reason: z.string().trim().max(2000).optional(),
  })
  .refine((d) => d.decision !== "rejected" || (d.reason && d.reason.length >= 5), {
    message: "Give a reason (at least 5 characters) so they know what to fix.",
    path: ["reason"],
  });
export type DecisionInput = z.infer<typeof decisionSchema>;
