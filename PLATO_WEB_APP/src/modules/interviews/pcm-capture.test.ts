import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";

const worklet = readFileSync("public/audio/pcm-capture-worklet.js", "utf8");

it.each([16000, 44100, 48000])("streams exactly 16 kHz PCM from a %i Hz microphone", (sampleRate) => {
  const frames: { pcm: ArrayBuffer; rms: number | null }[] = [];
  class AudioWorkletProcessor {
    port = { postMessage: (frame: (typeof frames)[number]) => frames.push(frame) };
  }
  type Processor = { process(inputs: Float32Array[][]): boolean };
  let capture!: Processor;
  let legacy!: Processor;
  runInNewContext(worklet, {
    AudioWorkletProcessor,
    sampleRate,
    registerProcessor(name: string, Processor: new (options?: { processorOptions: { packetMs: number } }) => Processor) {
      expect(name).toBe("pcm-capture");
      legacy = new Processor();
      capture = new Processor({ processorOptions: { packetMs: 20 } });
    },
  });

  legacy.process([[new Float32Array(sampleRate / 10)]]);
  expect(frames).toHaveLength(1);
  expect(frames.pop()?.rms).toBe(0);

  // Two seconds expose cumulative drift when 128-frame blocks don't divide evenly.
  for (let offset = 0; offset < 2 * sampleRate; offset += 128) {
    const block = new Float32Array(Math.min(128, 2 * sampleRate - offset));
    block.fill(offset < sampleRate ? 0.5 : -0.5);
    capture.process([[block]]);
  }
  expect(frames).toHaveLength(100);
  expect(frames.every(({ pcm }) => pcm.byteLength === 640)).toBe(true);
  expect(frames.filter(frame => frame.rms !== null)).toHaveLength(20);
  expect(frames[0].rms).toBeNull();
  expect(frames[4].rms).toBeCloseTo(0.5);
  expect(new Int16Array(frames[0].pcm)[0]).toBe(16383);
  expect(new Int16Array(frames[99].pcm)[0]).toBe(-16384);

  // The server needs continuous audio throughout the two-second pause.
  for (let i = 1; i <= 20; i++) {
    capture.process([[new Float32Array(sampleRate / 10)]]);
    expect(frames).toHaveLength(100 + i * 5);
    expect(frames.at(-1)?.rms).toBe(0);
  }
});
