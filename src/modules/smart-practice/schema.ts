import { z } from "zod";
import {
  PRACTICE_ASSESSMENTS,
  PRACTICE_DIFFICULTIES,
  smartPracticeRequestSchema,
  type PracticeAssessment,
  type PracticeDifficulty,
} from "@/modules/ai/smart-practice-schema";

/** Practice sets reuse the five-question quiz engine. */
export const SMART_PRACTICE_SIZE = 5;

export { PRACTICE_ASSESSMENTS, PRACTICE_DIFFICULTIES, smartPracticeRequestSchema };
export type { PracticeAssessment, PracticeDifficulty };
export type SmartPracticeRequest = z.output<typeof smartPracticeRequestSchema>;

export type PracticeTarget = {
  id: string;
  companyName: string;
  companyId: string | null;
  role: string | null;
  assessment: SmartPracticeRequest["assessment"] | null;
  targetDate: string | null;
};

export type WeakTopic = { id: string; name: string; reason: string };

export const adaptivePracticeSchema = z.object({ runId: z.guid() });
