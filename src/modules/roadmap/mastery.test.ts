import { describe, expect, it } from "vitest";
import { masteryLevel, passes } from "./mastery";

describe("roadmap mastery", () => {
  it("bands scores", () => {
    expect(masteryLevel(0)).toBe("weak");
    expect(masteryLevel(0.59)).toBe("weak");
    expect(masteryLevel(0.6)).toBe("learning");
    expect(masteryLevel(0.8)).toBe("strong");
  });
  it("passes at two thirds, like submit_topic_check", () => {
    expect(passes(2, 3)).toBe(true);
    expect(passes(1, 3)).toBe(false);
    expect(passes(3, 4)).toBe(true);
    expect(passes(0, 0)).toBe(false);
  });
});
