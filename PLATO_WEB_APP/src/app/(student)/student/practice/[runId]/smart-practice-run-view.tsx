"use client";

import type { QuizRunDetail } from "@/modules/quizzes";
import { QuizRunView } from "../../quizzes/[runId]/quiz-run-view";
import { retryAcademicQuizAction, submitAcademicQuizAction } from "../academic-actions";
import { startAdaptivePracticeAction, submitSmartPracticeAnswersAction } from "../actions";

/** Reuses the quiz engine with Smart Practice's own submit and adaptive retake. */
export function SmartPracticeRunView({ run, topicName, academic = false }: { run: QuizRunDetail; topicName: string; academic?: boolean }) {
  return (
    <QuizRunView
      run={run}
      topicName={topicName}
      submitAnswers={academic ? submitAcademicQuizAction : submitSmartPracticeAnswersAction}
      retake={() => academic ? retryAcademicQuizAction(run.id) : startAdaptivePracticeAction({ runId: run.id })}
      retakeLabel={academic ? "Retry quiz" : "Next adaptive set"}
      backHref="/student/practice"
      backLabel="All practice"
    />
  );
}
