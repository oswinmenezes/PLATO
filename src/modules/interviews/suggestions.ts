import type { AnalysisDimension, DeliveryMetrics, SuggestionDraft, VoiceAnalysis } from "@/modules/ai/voice-interview-schema";

export type { SuggestionDraft };

const DRILLS: Record<AnalysisDimension, Omit<SuggestionDraft, "reason">> = {
  knowledge: { title: "Revisit a missed concept and explain it with an example", topicId: null, minutes: 20 },
  confidence: { title: "Record a two-minute self-introduction", topicId: null, minutes: 10 },
  vocabulary: { title: "Rewrite three answers with precise terms", topicId: null, minutes: 15 },
  relevance: { title: "Answer the question in your first sentence", topicId: null, minutes: 10 },
  clarity: { title: "Practise point, reason, example answers", topicId: null, minutes: 10 },
  fluency: { title: "Read aloud for ten minutes, then retell it", topicId: null, minutes: 10 },
};

/**
 * Follow-ups after a voice interview: the AI's practice tasks first, then
 * rule-based drills for the weakest areas. They are only suggestions; the
 * student decides whether any becomes work in Today's checklist. At most three.
 */
export function suggestionsFromAnalysis(analysis: VoiceAnalysis, metrics: DeliveryMetrics): SuggestionDraft[] {
  const drafts: SuggestionDraft[] = [];
  const add = (draft: SuggestionDraft) => {
    if (drafts.length < 3 && !drafts.some((d) => d.title.toLowerCase() === draft.title.toLowerCase())) {
      drafts.push(draft);
    }
  };

  for (const suggestion of analysis.suggestions) add(suggestion);

  if (metrics.fillersPer100Words >= 4) {
    add({
      title: "Practise pausing instead of filler words",
      reason: `You used about ${metrics.fillersPer100Words} filler words per 100. Replace them with a short silent pause.`,
      topicId: null,
      minutes: 10,
    });
  }
  if (metrics.wordsPerMinute !== null && (metrics.wordsPerMinute > 180 || metrics.wordsPerMinute < 95)) {
    add({
      title: metrics.wordsPerMinute > 180 ? "Slow your speaking pace" : "Build a steadier speaking pace",
      reason: `Your pace was about ${metrics.wordsPerMinute} words per minute; 110 to 170 is easier to follow.`,
      topicId: null,
      minutes: 10,
    });
  }

  const weakest = (Object.entries(analysis.scores) as [AnalysisDimension, { score: number; note: string }][])
    .filter(([, value]) => value.score < 65)
    .sort((a, b) => a[1].score - b[1].score);
  for (const [dimension, value] of weakest) {
    add({ ...DRILLS[dimension], reason: value.note || `Your ${dimension} score was ${value.score}/100.` });
  }
  return drafts;
}
