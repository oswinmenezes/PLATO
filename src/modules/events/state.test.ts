import { describe, expect, it } from "vitest";
import { eventPhase, seatsLeft } from "./state";

const e = {
  status: "published",
  registration_closes_at: "2026-12-01T10:00:00Z",
  starts_at: "2026-12-02T10:00:00Z",
  ends_at: "2026-12-02T12:00:00Z",
};

describe("eventPhase", () => {
  it.each([
    ["2026-11-30T00:00:00Z", "registration_open"],
    ["2026-12-01T10:00:00Z", "registration_closed"],
    ["2026-12-02T11:00:00Z", "live"],
    ["2026-12-02T12:00:00Z", "ended"],
  ])("at %s is %s", (now, phase) => {
    expect(eventPhase(e, new Date(now))).toBe(phase);
  });

  it("cancelled wins", () => {
    expect(eventPhase({ ...e, status: "cancelled" }, new Date("2026-11-30T00:00:00Z"))).toBe("cancelled");
  });

  it("counts seats", () => {
    expect(seatsLeft({ capacity: 10, registered_count: 4 })).toBe(6);
    expect(seatsLeft({ capacity: null, registered_count: 4 })).toBeNull();
  });
});
