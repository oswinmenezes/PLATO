import { expect, it } from "vitest";
import { AnswerWarning, TranscriptBuilder } from "./live-tracking";

it("shows both speakers immediately and keeps their original words for the report", () => {
  const builder = new TranscriptBuilder();
  builder.addInterviewer("Hello", 1);
  expect(builder.snapshot()[0].text).toBe("Hello");
  builder.addInterviewer(", introduce yourself.", 30);
  builder.endInterviewerTurn();
  builder.addCandidate("I used", 100);
  expect(builder.snapshot().map(entry => entry.text)).toEqual(["Hello, introduce yourself.", "I used"]);
  builder.addCandidate(" Redis. मैंने", 200);
  builder.addCandidate(" caching use kiya.", 300);
  expect(builder.snapshot()[1]).toEqual({ role: "candidate", text: "I used Redis. मैंने caching use kiya.", atMs: 100 });
  expect(new TranscriptBuilder(builder.snapshot()).snapshot()).toEqual(builder.snapshot());
});

it("keeps late captions with the answer but starts a new answer after a short question", () => {
  const builder = new TranscriptBuilder();
  builder.addCandidate("I built", 0);
  builder.addInterviewer("Why?", 500);
  builder.addCandidate(" a cache.", 600);
  builder.endInterviewerTurn();
  builder.addCandidate("For speed.", 1500);
  expect(builder.snapshot().map(entry => entry.text)).toEqual(["I built a cache.", "Why?", "For speed."]);
});

it("waits four real seconds after playback even if microphone packets arrive in a burst", () => {
  const warning = new AnswerWarning();
  expect(warning.onChunk(false, 0)).toBeNull();
  warning.questionFinished();
  for (let i = 0; i < 200; i++) expect(warning.onChunk(false, 6000 + i)).toBeNull();
  expect(warning.onChunk(false, 9999)).toBeNull();
  expect(warning.onChunk(false, 10000)).toBe("warn");
  expect(warning.onChunk(false, 20000)).toBeNull();
});

it("cancels a pending reminder when speech begins and restarts the wait after mute", () => {
  const warning = new AnswerWarning();
  warning.questionFinished();
  warning.onChunk(false, 0);
  warning.pause();
  expect(warning.onChunk(false, 6000)).toBeNull();
  expect(warning.onChunk(true, 9500)).toBeNull();
  expect(warning.onChunk(false, 19000)).toBeNull();
  warning.questionFinished();
  warning.reset();
  expect(warning.onChunk(false, 23000)).toBeNull();
});

it("moves on once after eight seconds of continued silence following the reminder", () => {
  const warning = new AnswerWarning();
  warning.questionFinished();
  warning.onChunk(false, 0);
  expect(warning.onChunk(false, 4000)).toBe("warn");
  warning.questionFinished();
  warning.onChunk(false, 6000);
  expect(warning.onChunk(false, 13999)).toBeNull();
  expect(warning.onChunk(false, 14000)).toBe("skip");
  expect(warning.onChunk(false, 24000)).toBeNull();
});
