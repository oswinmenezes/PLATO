import { expect, it } from "vitest";
import { eventFormSchema } from "./schemas";

const input = {
  title: "Campus assessment",
  kind: "mcq_contest",
  mode: "online",
  registrationClosesAt: "2026-12-20T09:55",
  startsAt: "2026-12-20T10:00",
  endsAt: "2026-12-20T11:00",
};

it.each(["anytime", "end"])("allows %s without a minimum", (submission) => {
  expect(eventFormSchema.safeParse({ ...input, submission }).success).toBe(true);
});

it.each([undefined, "0", "-1", "1.5", "60", "90"])("rejects invalid minimum %s", (minutes) => {
  expect(eventFormSchema.safeParse({ ...input, submission: "minimum", minutes }).success).toBe(false);
});

it("accepts a minimum shorter than the window", () => {
  expect(eventFormSchema.parse({ ...input, submission: "minimum", minutes: "30" }).minutes).toBe(30);
});
