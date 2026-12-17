import { expect, test, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import InterviewsPage from "./page";
import NewInterviewPage from "./new/page";
vi.stubGlobal("React", React);
vi.mock("./actions", () => ({ resetVoiceInterviewLimitAction: vi.fn() }));
vi.mock("@/lib/auth/guards", () => ({requireStudent: async () => ({ userId: "student" })}));
vi.mock("@/lib/supabase/server", () => ({createClient: async () => ({})}));
vi.mock("@/modules/interviews", () => ({listInterviewSessions: async () => []}));
vi.mock("@/modules/roadmap/service", () => ({getActiveRoadmap: async () => ({})}));
vi.mock("@/components/dashboard-shell", () => ({PageHeader: ({actions}: {actions: React.ReactNode}) => actions}));
vi.mock("./new/new-interview-form", () => ({ NewInterviewForm: () => null }));
test("reset count is visible even with no interviews", async () => {
  expect(renderToStaticMarkup(await InterviewsPage())).toContain("Reset count");
  expect(renderToStaticMarkup(NewInterviewPage())).toContain("Reset count");
});
