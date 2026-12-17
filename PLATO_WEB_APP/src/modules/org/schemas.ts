import { z } from "zod";
import {
  contactPersonSchema,
  locationSchema,
  officialEmail,
  optionalText,
  optionalUrl,
} from "@/lib/schemas/request";

/** College (organization) verification request form. */
export const orgRequestSchema = z.object({
  name: z.string().trim().min(2, "Enter the college name.").max(200),
  officialEmail,
  website: optionalUrl,
  university: optionalText(200),
  aisheCode: optionalText(32),
  location: locationSchema,
  contact: contactPersonSchema,
});
export type OrgRequestInput = z.infer<typeof orgRequestSchema>;
