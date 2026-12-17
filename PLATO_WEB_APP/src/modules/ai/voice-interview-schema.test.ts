import { expect, it } from "vitest";
import {
  buildInterviewerInstruction, voiceInterviewRequestSchema, normalizeVoiceAnalysis, overallScore, SCORE_WEIGHTS,
} from "./voice-interview-schema";

it("instructs the voice interviewer to enforce concise, relevant answers", () => {
  const request = voiceInterviewRequestSchema.parse({
    interviewType: "technical",
    role: "Software Engineer",
    company: "",
    context: "Assess problem solving and communication.",
    durationMinutes: 10,
  });
  const prompt = buildInterviewerInstruction(request);
  expect(prompt).toContain("two or three concise points");
  expect(prompt).toContain("Respond to every finished answer");
  expect(prompt).toContain("irrelevant");
  expect(prompt).toContain("Do not supply the answer");
  expect(prompt).toContain("Be a demanding, fair interviewer");
});

it("requires specific knowledge evidence even for a polished speaker", () => {
  const delivery = { clarity: 100, confidence: 100, vocabulary: 100, relevance: 100, fluency: 100 };
  expect(normalizeVoiceAnalysis({ scores: delivery }, []).ok).toBe(false);
  expect(normalizeVoiceAnalysis({ scores: { ...delivery, knowledge: 90 } }, []).ok).toBe(false);
  const result = normalizeVoiceAnalysis({
    scores: { ...delivery, knowledge: { score: 10, note: "Incorrectly claimed binary search needs no sorting." } },
  }, []);
  if (!result.ok) throw Error(result.message);
  expect(overallScore(result.analysis.scores)).toBe(64);
  expect(Object.values(SCORE_WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
});
