import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/desktop/route";
import { launchAction } from "./actions";

const mocks = vi.hoisted(() => ({ event: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/guards", () => ({ assertAccess: () => ({ userId: "student" }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc: mocks.rpc }) }));
vi.mock("@/modules/events/service", () => ({ getEventForStudent: mocks.event }));

const id = "12345678-1234-4321-8234-123456789012";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.event.mockResolvedValue({ kind: "mcq_contest", registered: true });
});

it("issues an Electron launch link that the desktop endpoint can redeem for the selected event", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: { ok: true } }).mockResolvedValueOnce({ data: { id } });
  const { url } = await launchAction(id);
  expect(url).toMatch(/^plato-exam:\/\/launch\/[a-f0-9]{48}$/);
  const token = new URL(url!).pathname.slice(1);
  const response = await POST(new Request("http://localhost:3000/api/desktop", {
    method: "POST", body: JSON.stringify({ op: "redeem", token }),
  }));
  expect(await response.json()).toEqual({ id, session: expect.stringMatching(/^[a-f0-9]{48}$/) });
  const credential = mocks.rpc.mock.calls[0][1].credential;
  expect(credential).not.toBe(token);
  expect(mocks.rpc).toHaveBeenNthCalledWith(1, "desktop_exam", {
    op: "issue", credential, payload: { student: "student", event: id },
  });
  expect(mocks.rpc).toHaveBeenNthCalledWith(2, "desktop_exam", {
    op: "redeem", credential, payload: { session: expect.any(String) },
  });
});

it.each([
  { kind: "mcq_contest", registered: false },
  { kind: "mock_session", registered: true },
])("does not issue a desktop link for an ineligible event", async (event) => {
  mocks.event.mockResolvedValue(event);
  expect((await launchAction(id)).url).toBeUndefined();
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("shows a closed assessment error without launching Plato", async () => {
  mocks.rpc.mockResolvedValue({ data: { error: "This assessment has closed." } });
  expect(await launchAction(id)).toEqual({ error: "This assessment has closed." });
});
