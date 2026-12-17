import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  viewer: vi.fn(), login: vi.fn(), logout: vi.fn(), list: vi.fn(),
  issue: vi.fn(), event: vi.fn(), register: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ auth: { signOut: mocks.logout } }) }));
vi.mock("@/modules/identity/service", () => ({ getViewer: mocks.viewer }));
vi.mock("@/modules/identity/auth", () => ({ signInWithPassword: mocks.login }));
vi.mock("@/modules/events/desktop", () => ({
  listDesktopExams: mocks.list, desktopExam: mocks.issue, secret: () => "ticket",
}));
vi.mock("@/modules/events/service", () => ({ getEventForStudent: mocks.event, registerForEvent: mocks.register }));

const id = "12345678-1234-4321-8234-123456789012";
const send = (data: object) => POST(new Request("https://example.org/api/desktop/account", {
  method: "POST", headers: { "x-plato-client": "desktop" }, body: JSON.stringify(data),
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.viewer.mockResolvedValue({ userId: "me", accountType: "student", roleConfirmed: true, displayName: "Test" });
  mocks.event.mockResolvedValue({ kind: "mcq_contest", status: "published", registered: true });
});

it("uses website credentials and only returns the student identity", async () => {
  mocks.login.mockResolvedValue({ ok: true });
  const result = await send({ op: "login", email: "a@example.org", password: "test" });
  expect(mocks.login).toHaveBeenCalledWith(expect.anything(), { email: "a@example.org", password: "test" });
  expect(await result.json()).toEqual({ id: "me", name: "Test" });
});

it("rejects expired and non-student sessions before loading exams", async () => {
  mocks.viewer.mockResolvedValueOnce(null).mockResolvedValueOnce({ accountType: "org_staff", roleConfirmed: true });
  expect((await send({ op: "list" })).status).toBe(401);
  expect((await send({ op: "list" })).status).toBe(401);
  expect(mocks.list).not.toHaveBeenCalled();
});

it("never accepts a student ID from the desktop", async () => {
  mocks.issue.mockResolvedValue({ ok: true });
  const result = await send({ op: "launch", id, student: "another" });
  expect(mocks.issue).toHaveBeenCalledWith("issue", "ticket", { student: "me", event: id });
  expect(await result.json()).toEqual({ ticket: "ticket" });
});

it("rejects unregistered students and propagates deadline or repeat-attempt errors", async () => {
  mocks.event.mockResolvedValueOnce({ kind: "mcq_contest", status: "published", registered: false });
  expect((await send({ op: "launch", id })).status).toBe(409);
  expect(mocks.issue).not.toHaveBeenCalled();
  mocks.issue.mockResolvedValue({ error: "Closed" });
  expect(await (await send({ op: "launch", id })).json()).toEqual({ error: "Closed" });
});

it("signing out leaves other devices signed in", async () => {
  await send({ op: "logout" });
  expect(mocks.logout).toHaveBeenCalledWith({ scope: "local" });
});
