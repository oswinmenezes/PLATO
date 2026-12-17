import { expect, it } from "vitest";
import {
  answerLengths, summarizeDelivery, buildInterviewerInstruction, voiceInterviewRequestSchema, normalizeVoiceAnalysis, overallScore, SCORE_WEIGHTS,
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
  expect(prompt).toContain("English only");
  expect(prompt).toContain("at least 80%");
  expect(prompt).toContain("equivalent wording");
  expect(prompt).toContain("Never call it wrong");
  expect(prompt).toContain("neutral follow-up");
  expect(prompt).toContain("firm, neutral tone");
  expect(prompt).toContain("Demand concrete evidence");
  expect(prompt).toContain("Never interrupt the candidate");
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

it("charts candidate answers in order using the same word counts as the report", () => {
  const transcript = [
    { role: "interviewer", atMs: 1, text: "Why use a cache?" },
    { role: "candidate", atMs: 5, text: "It's faster." },
    { role: "interviewer", atMs: 10, text: "Why?" },
    { role: "candidate", atMs: 15, text: "We avoid repeated queries." },
  ] as const;
  const answers = answerLengths([...transcript]);
  expect(answers.map(a => [a.atMs, a.words])).toEqual([[5, 2], [15, 4]]);
  const metrics = summarizeDelivery([...transcript], []);
  expect(answers.reduce((total, a) => total + a.words, 0)).toBe(metrics.words);
  expect(metrics.pauseShare).toBeNull();
  expect(answerLengths([])).toEqual([]);
});

it("opens with the company and role, requests an introduction, and respects skips", () => {
  const request = voiceInterviewRequestSchema.parse({
    interviewType: "technical", company: "Acme", role: "Data Analyst",
    context: "Assess SQL and statistics.", durationMinutes: 10,
  });
  const prompt = buildInterviewerInstruction(request);
  expect(prompt).toContain("Hello, I'm with the hiring team at Acme.");
  expect(prompt).toContain("I see you've applied for the Data Analyst position. Could you start by introducing yourself?");
  expect(prompt).toContain("Wait for the introduction");
  expect(prompt).toContain("Okay, let's move on to the next question.");
  expect(prompt).toContain("Do not probe the skipped topic");
  const generic = buildInterviewerInstruction({ ...request, role: "", company: "" });
  expect(generic).toContain("Hello, thanks for joining us today. Could you start by introducing yourself?");
});

it("counts original multilingual speech toward report eligibility without translation", () => {
  const answer = "मैंने एक प्रोजेक्ट बनाया था";
  const transcript = [{ role: "candidate" as const, text: Array(5).fill(answer).join(" "), atMs: 100 }];
  expect(summarizeDelivery(transcript, []).words).toBe(25);
  expect(answerLengths(transcript)[0].words).toBe(25);
});
