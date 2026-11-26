import { z } from "zod";
import {
  contactPersonSchema,
  locationSchema,
  officialEmail,
  optionalText,
  optionalUrl,
} from "@/lib/schemas/request";

/** Company verification request form. */
export const companyRequestSchema = z.object({
  name: z.string().trim().min(2, "Enter the company name.").max(200),
  officialEmail,
  website: optionalUrl,
  emailDomain: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => v.replace(/^@/, ""))
    .refine((v) => v === "" || /^[a-z0-9.-]+\.[a-z]{2,}$/.test(v), "Enter a domain like company.com")
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  cin: optionalText(32),
  gstin: optionalText(32),
  location: locationSchema,
  contact: contactPersonSchema,
});
export type CompanyRequestInput = z.infer<typeof companyRequestSchema>;
