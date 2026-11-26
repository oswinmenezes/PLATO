import { describe, expect, it } from "vitest";
import { utcToZonedLocal, zonedLocalToUtc } from "./time";

describe("time", () => {
  it("converts IST wall time to UTC and back", () => {
    expect(zonedLocalToUtc("2026-12-05T18:30", "Asia/Kolkata")).toBe("2026-12-05T13:00:00.000Z");
    expect(utcToZonedLocal("2026-12-05T13:00:00.000Z", "Asia/Kolkata")).toBe("2026-12-05T18:30");
  });

  it("handles DST zones", () => {
    // New York is UTC-4 in July, UTC-5 in December.
    expect(zonedLocalToUtc("2026-07-01T09:00", "America/New_York")).toBe("2026-07-01T13:00:00.000Z");
    expect(zonedLocalToUtc("2026-12-01T09:00", "America/New_York")).toBe("2026-12-01T14:00:00.000Z");
  });

  it("rejects malformed input", () => {
    expect(zonedLocalToUtc("05/12/2026 6pm")).toBeNull();
  });
});
