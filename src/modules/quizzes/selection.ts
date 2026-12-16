/** Practice quizzes always use five questions; scored tests live in the Test App. */
export const QUIZ_SIZE = 5;

export type QuizCandidate = { id: string };

/** Shuffle a copy with an injectable random source so selection is testable. */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

/**
 * Prefer questions the student has never attempted, then fill any remaining
 * places with earlier questions so practice never runs dry.
 */
export function pickQuizQuestions(
  candidates: readonly QuizCandidate[],
  seenIds: readonly string[],
  count = QUIZ_SIZE,
  random: () => number = Math.random,
): string[] {
  const available = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const seen = new Set(seenIds);
  const unseen: string[] = [];
  const previouslySeen: string[] = [];

  for (const id of available.keys()) {
    (seen.has(id) ? previouslySeen : unseen).push(id);
  }

  return [...shuffled(unseen, random), ...shuffled(previouslySeen, random)].slice(0, count);
}
