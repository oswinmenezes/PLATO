import { z } from "zod";

export const EMPLOYMENT_TYPES = [
  { value: "full_time", label: "Full-time" },
  { value: "internship", label: "Internship" },
  { value: "internship_ppo", label: "Internship + PPO" },
  { value: "contract", label: "Contract" },
] as const;
export const WORK_MODES = [
  { value: "onsite", label: "On-site" },
  { value: "hybrid", label: "Hybrid" },
  { value: "remote", label: "Remote" },
] as const;

export const PIPELINE = ["applied", "shortlisted", "assessment", "interview", "selected"] as const;
export const APPLICATION_STATUS_LABELS: Record<string, string> = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  assessment: "Assessment",
  interview: "Interview",
  selected: "Selected",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export const RESUME_MAX_BYTES = 2 * 1024 * 1024;

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const list = (v: unknown) =>
  typeof v === "string"
    ? [...new Set(v.split(",").map((s) => s.trim()).filter(Boolean))]
    : v;

export const jobFormSchema = z
  .object({
    title: z.string().trim().min(3, "Give the role a title.").max(140),
    description: z.string().trim().max(10000).default(""),
    employmentType: z.enum(EMPLOYMENT_TYPES.map((e) => e.value) as [string, ...string[]]),
    workMode: z.enum(WORK_MODES.map((e) => e.value) as [string, ...string[]]),
    location: z.preprocess(blank, z.string().trim().max(200).optional()),
    ctcMin: z.preprocess(blank, z.coerce.number().min(0).max(1000).optional()),
    ctcMax: z.preprocess(blank, z.coerce.number().min(0).max(1000).optional()),
    assessmentType: z.preprocess(blank, z.string().optional()),
    minCgpa: z.preprocess(blank, z.coerce.number().min(0, "CGPA is 0 to 10.").max(10, "CGPA is 0 to 10.").optional()),
    maxBacklogs: z.preprocess(blank, z.coerce.number().int().min(0).max(100).optional()),
    departments: z.preprocess(list, z.array(z.string().max(120)).max(40)).default([]),
    graduationYears: z.preprocess(
      list,
      z.array(z.coerce.number().int().min(2000, "Use 4-digit years.").max(2100, "Use 4-digit years.")).max(10),
    ).default([]),
    applyDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter the application deadline."),
    intent: z.enum(["draft", "open", "close"]).default("draft"),
  })
  .refine((v) => v.ctcMin === undefined || v.ctcMax === undefined || v.ctcMax >= v.ctcMin, {
    message: "Maximum must be at least the minimum.",
    path: ["ctcMax"],
  });
export type JobFormInput = z.infer<typeof jobFormSchema>;

export const applySchema = z.object({
  jobId: z.guid(),
  resumePath: z.string().min(10).max(300),
  coverNote: z.preprocess(blank, z.string().trim().max(2000).optional()),
  consent: z.literal("on", "You need to agree to share your profile to apply."),
});

export const statusChangeSchema = z
  .object({
    applicationId: z.guid(),
    status: z.enum(["shortlisted", "assessment", "interview", "selected", "rejected"]),
    note: z.preprocess(blank, z.string().trim().max(1000).optional()),
    /** Wall-clock time in the company user's timezone, for Assessment/Interview. */
    scheduledAt: z.preprocess(blank, z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Use a valid date and time.").optional()),
  })
  .refine((v) => !v.scheduledAt || v.status === "assessment" || v.status === "interview", {
    message: "Only assessments and interviews can be scheduled.",
    path: ["scheduledAt"],
  });

export const SCHEDULABLE = ["assessment", "interview"] as const;
