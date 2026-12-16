"use client";

import type { QuizRunDetail } from "@/modules/quizzes";
import { QuizRunView } from "../../quizzes/[runId]/quiz-run-view";
import { startAdaptivePracticeAction, submitSmartPracticeAnswersAction } from "../actions";

/** Reuses the quiz engine with Smart Practice's own submit and adaptive retake. */
export function SmartPracticeRunView({ run, topicName }: { run: QuizRunDetail; topicName: string }) {
  return (
    <QuizRunView
      run={run}
      topicName={topicName}
      submitAnswers={submitSmartPracticeAnswersAction}
      retake={() => startAdaptivePracticeAction({ runId: run.id })}
      retakeLabel="Next adaptive set"
      backHref="/student/practice"
      backLabel="All practice"
    />
  );
}
