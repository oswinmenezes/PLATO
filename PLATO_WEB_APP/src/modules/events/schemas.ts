import { z } from "zod";

export const EVENT_KINDS = [
  { value: "mcq_contest", label: "MCQ contest", description: "Taken in the Plato Test App" },
  { value: "mock_session", label: "Mock interview session", description: "Taken in the web app" },
  { value: "other", label: "Other event", description: "Talk, workshop, drive, hackathon…" },
] as const;
export type EventKind = (typeof EVENT_KINDS)[number]["value"];
const KIND_VALUES = EVENT_KINDS.map((k) => k.value) as [EventKind, ...EventKind[]];

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const localDateTime = (label: string) =>
  z.string(`Enter the ${label}.`).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, `Enter the ${label}.`);

/** Admin event form. Times are wall-clock in the admin's timezone. */
export const eventFormSchema = z
  .object({
    title: z.string().trim().min(3, "Give the event a title.").max(140),
    description: z.string().trim().max(5000).default(""),
    kind: z.enum(KIND_VALUES),
    mode: z.enum(["online", "offline"]),
    location: z.preprocess(blank, z.string().trim().max(300).optional()),
    joinUrl: z.preprocess(blank, z.url({ protocol: /^https$/, message: "Use a full https:// link." }).optional()),
    startsAt: localDateTime("start time"),
    endsAt: localDateTime("end time"),
    registrationClosesAt: localDateTime("registration deadline"),
    capacity: z.preprocess(blank, z.coerce.number().int().min(1, "Capacity must be at least 1.").max(100000).optional()),
    submission: z.enum(["anytime", "minimum", "end"]).default("anytime"),
    minutes: z.coerce.number().int().positive().optional(),
    intent: z.enum(["draft", "publish"]).default("draft"),
  })
  .refine((v) => v.kind !== "mcq_contest" || v.submission !== "minimum" ||
    (!!v.minutes && v.minutes * 60000 < Date.parse(v.endsAt + "Z") - Date.parse(v.startsAt + "Z")),
    { message: "Enter whole minutes shorter than the assessment window.", path: ["minutes"] })
  .refine((v) => v.endsAt > v.startsAt, { message: "The event must end after it starts.", path: ["endsAt"] })
  .refine((v) => v.registrationClosesAt <= v.startsAt, {
    message: "Registration must close before the event starts.",
    path: ["registrationClosesAt"],
  })
  .refine((v) => v.mode === "online" || v.location, { message: "Enter the venue for an offline event.", path: ["location"] });
export type EventFormInput = z.infer<typeof eventFormSchema>;

export const resultRowSchema = z.object({
  studentId: z.guid(),
  rank: z.preprocess(blank, z.coerce.number().int().min(1).max(100000).optional()),
  score: z.preprocess(blank, z.coerce.number().min(-999999).max(999999).optional()),
  remarks: z.preprocess(blank, z.string().trim().max(500).optional()),
});
export const resultsSchema = z.array(resultRowSchema).max(5000);
export type ResultRow = z.infer<typeof resultRowSchema>;
