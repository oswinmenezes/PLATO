import { useState } from "react";
import { answerLengths, type TranscriptEntry } from "@/modules/ai/voice-interview-schema";
import { chartColors } from "./chart-colors";

export function DeliveryCharts({ transcript, pauseShare }: {
  transcript: TranscriptEntry[];
  pauseShare: number | null;
}) {
  const answers = answerLengths(transcript);
  const [selected, select] = useState(0);
  const answer = answers[selected] ?? answers[0];
  const max = Math.max(1, ...answers.map(item => item.words));
  const pauses = pauseShare == null ? null : Math.round(pauseShare * 100);

  return (
    <div className="flex min-w-0 flex-col gap-6 lg:flex-row">
      {pauses !== null && (
        <figure className="flex items-center gap-4 lg:w-64 lg:shrink-0">
          <div className="relative size-28 shrink-0">
            <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
              <g fill="none" strokeWidth="11">
                <circle cx="50" cy="50" r="43" stroke={chartColors.orange} />
                <circle cx="50" cy="50" r="43" pathLength="100" strokeDasharray={`${100 - pauses} 100`}
                  stroke={chartColors.blue} />
              </g>
            </svg>
            <div className="absolute inset-0 grid content-center text-center">
              <span className="text-xl font-semibold tabular-nums">{100 - pauses}%</span>
              <span className="text-xs text-muted-foreground">speaking</span>
            </div>
          </div>
          <figcaption className="space-y-2">
            <h3 className="font-medium">Answer time</h3>
            <p className="flex items-center gap-2 text-xs">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: chartColors.orange }} />{pauses}% pauses
            </p>
            <p className="text-xs text-muted-foreground">Excludes time before you started speaking.</p>
          </figcaption>
        </figure>
      )}
      {answer && (
        <figure className="min-w-0 flex-1 space-y-3">
          <figcaption>
            <h3 className="font-medium">Words per answer</h3>
            <p className="text-xs text-muted-foreground">Select a bar to review that answer in the transcript.</p>
          </figcaption>
          <div className="flex gap-1 overflow-x-auto px-1 py-2">
            {answers.map(({ words, atMs }, index) => (
              <button type="button" key={`${atMs}-${index}`}
                aria-label={`Answer ${index + 1}, ${words} words`} aria-pressed={answer === answers[index]}
                onClick={() => select(index)}
                className="group flex h-32 min-w-10 max-w-20 flex-1 cursor-pointer flex-col items-center justify-end gap-1 rounded-sm text-xs tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2">
                <span>{words}</span>
                <span style={{
                  height: `${(words / max) * 80}px`,
                  backgroundColor: answer === answers[index] ? chartColors.purple : chartColors.blue,
                }}
                  className="min-h-px w-4/5 rounded-t-sm group-hover:brightness-90" />
                <span className="w-full border-t pt-1 text-muted-foreground">{index + 1}</span>
              </button>
            ))}
          </div>
          <div aria-live="polite" className="space-y-1 rounded-r-lg border-l-4 border-border bg-secondary p-3">
            <p className="text-xs font-medium">Answer {answers.indexOf(answer) + 1} · {answer.words} {answer.words === 1 ? "word" : "words"}</p>
            <p lang="en" translate="no" className="max-h-32 overflow-y-auto text-sm leading-relaxed wrap-anywhere">{answer.text}</p>
          </div>
        </figure>
      )}
    </div>
  );
}
