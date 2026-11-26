import { z } from "zod";

export const CAREER_DOMAINS = [
  { value: "tech", label: "Software & IT", description: "Developer, SDE, QA, cloud, security" },
  { value: "data", label: "Data & AI", description: "Analyst, data scientist, ML engineer" },
  { value: "core_engineering", label: "Core engineering", description: "Mechanical, civil, electrical, electronics" },
  { value: "consulting", label: "Consulting", description: "Business and technology consulting" },
  { value: "finance", label: "Finance", description: "Banking, quant, fintech, accounting" },
  { value: "management", label: "Management", description: "Product, operations, sales, marketing" },
  { value: "legal", label: "Legal", description: "Corporate law, compliance, policy" },
  { value: "design", label: "Design", description: "UI/UX, product and visual design" },
  { value: "other", label: "Something else", description: "Not listed here" },
] as const;
export type CareerDomain = (typeof CAREER_DOMAINS)[number]["value"];
const DOMAIN_VALUES = CAREER_DOMAINS.map((d) => d.value) as [CareerDomain, ...CareerDomain[]];

export const ASSESSMENT_TYPES = [
  { value: "online_test", label: "Online aptitude test" },
  { value: "coding_round", label: "Coding round" },
  { value: "technical_interview", label: "Technical interview" },
  { value: "hr_interview", label: "HR interview" },
  { value: "group_discussion", label: "Group discussion" },
  { value: "case_interview", label: "Case interview" },
  { value: "other", label: "Other / not sure" },
] as const;
export type AssessmentType = (typeof ASSESSMENT_TYPES)[number]["value"];
const ASSESSMENT_VALUES = ASSESSMENT_TYPES.map((a) => a.value) as [AssessmentType, ...AssessmentType[]];

export const DOCUMENT_TYPES = [
  { value: "marksheet", label: "Latest marksheet / grade card" },
  { value: "degree_certificate", label: "Degree or provisional certificate" },
  { value: "bonafide_certificate", label: "Bonafide certificate" },
  { value: "college_id", label: "College ID card" },
  { value: "other", label: "Other official document" },
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number]["value"];
const DOCUMENT_VALUES = DOCUMENT_TYPES.map((d) => d.value) as [DocumentType, ...DocumentType[]];

export const MAX_TARGETS = 10;
export const DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;

const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const targetCompanySchema = z.object({
  companyName: z.string().trim().min(1, "Enter a company name.").max(120),
  role: z.preprocess(blankToUndefined, z.string().trim().max(120).optional()),
  assessmentType: z.preprocess(blankToUndefined, z.enum(ASSESSMENT_VALUES).optional()),
  targetDate: z.preprocess(blankToUndefined, z.iso.date("Use a valid date.").optional()),
});
export type TargetCompanyInput = z.infer<typeof targetCompanySchema>;

export const onboardingSchema = z.object({
  domains: z.array(z.enum(DOMAIN_VALUES)).min(1, "Pick at least one career domain.").max(5, "Pick up to 5."),
  targets: z.array(targetCompanySchema).max(MAX_TARGETS, `Add up to ${MAX_TARGETS} companies.`),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

const optionalUrl = z.preprocess(
  blankToUndefined,
  z.url({ protocol: /^https?$/, message: "Enter a full URL starting with https://" }).max(2048).optional(),
);

export const profileDetailsSchema = z.object({
  displayName: z.string().trim().min(2, "Enter your name.").max(80),
  headline: z.preprocess(blankToUndefined, z.string().trim().max(160).optional()),
  phone: z.preprocess(
    blankToUndefined,
    z.string().trim().regex(/^\+?[0-9][0-9\s-]{7,16}$/, "Enter a valid phone number.").optional(),
  ),
  contactEmail: z.preprocess(blankToUndefined, z.email("Enter a valid email.").trim().toLowerCase().optional()),
  skills: z
    .string()
    .max(1000)
    .transform((s) => [...new Set(s.split(",").map((x) => x.trim()).filter(Boolean))])
    .pipe(z.array(z.string().max(40, "Keep each skill under 40 characters.")).max(50, "Add up to 50 skills.")),
  domains: z.array(z.enum(DOMAIN_VALUES)).min(1, "Pick at least one career domain.").max(5),
  github: optionalUrl,
  linkedin: optionalUrl,
  portfolio: optionalUrl,
});
export type ProfileDetailsInput = z.infer<typeof profileDetailsSchema>;

export const selfReportedAcademicsSchema = z.object({
  legalName: z.string().trim().min(2, "Enter your name as on your marksheet.").max(120),
  department: z.string().trim().min(2, "Enter your branch or department.").max(120),
  graduationDate: z.iso.date("Choose your expected graduation date."),
  cgpa: z.coerce.number("Enter your CGPA.").min(0, "CGPA is between 0 and 10.").max(10, "CGPA is between 0 and 10."),
  backlogs: z.coerce.number("Enter the number of active backlogs.").int().min(0).max(100),
});
export type SelfReportedAcademicsInput = z.infer<typeof selfReportedAcademicsSchema>;

export const joinCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(8, "Enter the full code from your college's email.")
    .max(64),
});

export const submitDocumentSchema = z.object({
  docType: z.enum(DOCUMENT_VALUES, "Choose the document type."),
  storagePath: z.string().min(10).max(300),
});
