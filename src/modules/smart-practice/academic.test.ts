import { afterEach, expect, it, vi } from "vitest";
import { generateAcademicQuiz } from "@/modules/ai/academic-practice";
import { gradeAcademic, MAX_PDF_BYTES, readAcademicInput } from "./academic-schema";

vi.mock("server-only", () => ({}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const questions = Array.from({ length: 5 }, (_, index) => ({
  id: String(index), topicId: "academic", prompt: `What is ${index} plus one?`,
  options: [1, 2, 3, 4].map((value) => String(value + index)), answerIndex: 0, explanation: "Add one.",
}));

function form(text: string, contents?: string) {
  const data = new FormData();
  data.set("instructions", text);
  data.set("difficulty", "hard");
  if (contents) data.set("pdf", new File([contents], "notes.pdf", { type: "application/pdf" }));
  return data;
}

it.each([["Algebra", false], ["", true], ["Focus on chapter 2", true], ["SQL joins. Include: When should I use a LEFT JOIN?", true]] as const)(
  "sends the chosen focus %s and PDF attachment %s to Gemini", async (text, attach) => {
    const contents = "%PDF-1.7\nfixture\n%%EOF";
    const input = await readAcademicInput(form(text, attach ? contents : undefined));
    if (!input.ok) throw Error(input.message);
    vi.stubEnv("GEMINI_API_KEY", "test");
    let payload = "";
    vi.stubGlobal("fetch", async (url: RequestInfo, init?: RequestInit) => {
      payload = url instanceof Request ? await url.text() : String(init?.body);
      return Response.json({ candidates: [{ content: { role: "model", parts: [
        { text: JSON.stringify({ subject: "Arithmetic", questions }) },
      ] } }] });
    });
    const quiz = await generateAcademicQuiz(input);
    expect(quiz.ok).toBe(true);
    const parts = JSON.parse(payload).contents[0].parts;
    expect(JSON.parse(parts.at(-1).text)).toEqual({ request: text, difficulty: "hard" });
    expect(parts).toHaveLength(attach ? 2 : 1);
    if (attach) expect(parts[0].inlineData).toEqual({
      mimeType: "application/pdf", data: Buffer.from(contents).toString("base64"),
    });
  });

it("rejects missing material, fake PDFs, oversized files and excessive instructions", async () => {
  for (const request of [form("  "), form("math", "fake"), form("", "x".repeat(MAX_PDF_BYTES + 1)), form("a".repeat(2001))]) {
    expect((await readAcademicInput(request)).ok).toBe(false);
  }
});

it("grades by question ID and rejects duplicate or missing answers", () => {
  const answers = questions.map(({ id }) => ({ questionId: id, selectedIndex: id === "1" ? 2 : 0 })).reverse();
  expect(gradeAcademic(questions, answers)).toMatchObject({ score: 80, correctCount: 4 });
  expect(gradeAcademic(questions, answers.slice(1))).toBeNull();
  expect(gradeAcademic(questions, [answers[1], ...answers.slice(1)])).toBeNull();
});
