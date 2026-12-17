import { deflateSync } from "node:zlib";
import { beforeEach, expect, it, vi } from "vitest";
import { createCompanyEventAction } from "./actions";

const { rpc, insert, redirect } = vi.hoisted(() => ({ rpc: vi.fn(), insert: vi.fn(), redirect: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/auth/guards", () => ({
  assertAccess: async () => ({ company: { id: "staff-company" }, timezone: "Asia/Kolkata" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ rpc, from: () => ({ insert }) }),
}));

function form(kind = "mcq_contest") {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    title: "Hiring assessment",
    kind,
    mode: "online",
    intent: "publish",
    startsAt: "2027-04-05T12:00",
    endsAt: "2027-04-05T13:00",
    registrationClosesAt: "2027-04-05T11:00",
    joinUrl: "",
    capacity: "",
    owner_id: "untrusted",
    questionsJson: JSON.stringify([{ prompt: "Choose B", options: ["A", "B"], correctIndex: 1 }]),
  }))
    data.set(key, value);
  return data;
}

beforeEach(() => vi.clearAllMocks());

it("publishes company questions and times in a single call for the signed-in company", async () => {
  rpc.mockResolvedValueOnce({ data: "quiz", error: null });
  const data = form();
  data.set("submission", "minimum");
  data.set("minutes", "15");
  await createCompanyEventAction({ status: "idle" }, data);
  expect(rpc).toHaveBeenCalledWith("create_assessment_event", {
    details: expect.objectContaining({
      owner_type: "company",
      owner_id: "staff-company",
      starts_at: "2027-04-05T06:30:00.000Z",
      stay_minutes: 15,
      status: "published",
    }),
    questions: [expect.objectContaining({ correctIndex: 1 })],
  });
  expect(insert).not.toHaveBeenCalled();
  expect(redirect).toHaveBeenCalledWith("/company/events/quiz");
});

it("creates ordinary listings without requiring assessment tables", async () => {
  insert.mockReturnValueOnce({ select: () => ({ single: async () => ({ data: { id: "listing" } }) }) });
  await createCompanyEventAction({ status: "idle" }, form("other"));
  expect(insert.mock.calls[0][0]).not.toHaveProperty("stay_minutes");
  expect(redirect).toHaveBeenCalledWith("/company/events/listing");
  expect(rpc).not.toHaveBeenCalled();
});

it("reports missing migrations instead of redirecting after a failed publish", async () => {
  rpc.mockResolvedValueOnce({ error: { code: "PGRST202" } });
  const result = await createCompanyEventAction({ status: "idle" }, form());
  expect(result.message).toMatch(/migrations/);
  expect(redirect).not.toHaveBeenCalled();
});

it("rejects an empty assessment before creating any event", async () => {
  const data = form();
  data.set("questionsJson", "[]");
  const result = await createCompanyEventAction({ status: "idle" }, data);
  expect(result.status).toBe("error");
  expect(rpc).not.toHaveBeenCalled();
});

// A one-page PDF with a compressed text stream, like a word processor export.
function pdfForm(lines: string[]) {
  const text = lines.map((line) => `<${Buffer.from(line).toString("hex")}> Tj T*`).join("\n");
  const stream = deflateSync(`BT /F1 12 Tf 20 740 Td 16 TL ${text} ET`);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} /Filter /FlateDecode >>\nstream\n${stream.toString("latin1")}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  for (const [i, obj] of objects.entries()) {
    xref += `${String(pdf.length).padStart(10, "0")} 00000 n \n`;
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  }
  pdf += `${xref}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF`;
  const data = form();
  data.set("questionsJson", "[]");
  data.set("questionsPdf", new File([Buffer.from(pdf, "latin1")], "quiz.pdf", { type: "application/pdf" }));
  return data;
}

it("publishes all questions and answer keys from a compressed PDF", async () => {
  rpc.mockResolvedValueOnce({ data: "quiz", error: null });
  const data = pdfForm([
    "Q1. Which is a fruit?",
    "A) Carrot",
    "B) Apple",
    "Answer: B",
    "Question 2: Select a color. A. Red B. Cake C. Bread D. Cat Answer: A",
  ]);
  await createCompanyEventAction({ status: "idle" }, data);
  expect(rpc).toHaveBeenCalledWith("create_assessment_event", {
    details: expect.objectContaining({ kind: "mcq_contest", status: "published" }),
    questions: [
      expect.objectContaining({ prompt: "Which is a fruit?", options: ["Carrot", "Apple"], correctIndex: 1 }),
      expect.objectContaining({ options: ["Red", "Cake", "Bread", "Cat"], correctIndex: 0 }),
    ],
  });
  expect(insert).not.toHaveBeenCalled();
});

it("rejects the entire PDF if a question has no answer key", async () => {
  const data = pdfForm(["Q1. Choose A. A) Cat B) Dog Answer: A", "Q2. Choose B. A) Sky B) Sea"]);
  const result = await createCompanyEventAction({ status: "idle" }, data);
  expect(result.message).toMatch(/PDF question 2/);
  expect(rpc).not.toHaveBeenCalled();
  expect(insert).not.toHaveBeenCalled();
});
