"use client";

import { PlayIcon, SparklesIcon, WandSparklesIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { QuizTopic } from "@/modules/quizzes";
import {
  PRACTICE_ASSESSMENTS,
  PRACTICE_DIFFICULTIES,
  type PracticeAssessment,
  type PracticeDifficulty,
  type PracticeTarget,
  type WeakTopic,
} from "@/modules/smart-practice/schema";
import { startSmartPracticeAction } from "./actions";

const ASSESSMENT_LABEL: Record<PracticeAssessment, string> = {
  aptitude: "Aptitude",
  technical: "Technical",
  coding: "Coding",
  hr: "HR",
  domain: "Domain",
};

const DIFFICULTY_LABEL: Record<PracticeDifficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

type CompanyMode = "saved" | "custom";

/** Company-specific setup: saved targets or a new company, with weak-topic focus. */
export function PracticeSetupForm({
  targets,
  topics,
  weakTopics,
  configured,
}: {
  targets: PracticeTarget[];
  topics: QuizTopic[];
  weakTopics: WeakTopic[];
  configured: boolean;
}) {
  const router = useRouter();
  const [companyMode, setCompanyMode] = useState<CompanyMode>(targets.length ? "saved" : "custom");
  const [companyId, setCompanyId] = useState(targets[0]?.id ?? "");
  const [customCompany, setCustomCompany] = useState("");
  const [role, setRole] = useState(targets[0]?.role ?? "");
  const [assessment, setAssessment] = useState<PracticeAssessment>("aptitude");
  const [difficulty, setDifficulty] = useState<PracticeDifficulty>("easy");
  const [topicId, setTopicId] = useState(topics[0]?.id ?? "");
  const [weakTopicIds, setWeakTopicIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const selectedWeak = weakTopicIds.filter((id) => id !== topicId).slice(0, 6);
  const suggestedWeak = weakTopics.filter((topic) => topic.id !== topicId).slice(0, 6);
  const activeCompany =
    companyMode === "saved" ? targets.find((target) => target.id === companyId)?.companyName : customCompany.trim();

  function chooseTarget(id: string) {
    setCompanyId(id);
    const target = targets.find((row) => row.id === id);
    if (target?.role) setRole(target.role);
    if (target?.assessment && PRACTICE_ASSESSMENTS.includes(target.assessment as PracticeAssessment)) {
      setAssessment(target.assessment as PracticeAssessment);
    }
  }

  function toggleWeak(id: string) {
    setWeakTopicIds((current) =>
      current.includes(id) ? current.filter((topic) => topic !== id) : [...current.filter((t) => t !== topicId), id].slice(0, 6),
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!activeCompany) {
      const message = "Choose a saved target or enter a company name.";
      setError(message);
      toast.error(message);
      return;
    }
    start(async () => {
      const result = await startSmartPracticeAction({
        companyName: activeCompany,
        companyId: companyMode === "saved" ? companyId : null,
        role: role.trim(),
        assessment,
        difficulty,
        topicId,
        weakTopicIds: selectedWeak,
      });
      if (!result.ok) {
        setError(result.message);
        toast.error(result.message);
        return;
      }
      router.push(`/student/practice/${result.runId}`);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <WandSparklesIcon className="size-4 text-primary" />
          Build a practice set
        </CardTitle>
        <CardDescription>
          Five questions for a company, role and assessment. Approved verified questions come first; AI-written
          questions only fill the gaps and are always labelled.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {topics.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No approved practice questions are available yet. Check back soon.
          </p>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="practice-company-source">Company source</FieldLabel>
                <Select value={companyMode} onValueChange={(value) => setCompanyMode(value as CompanyMode)}>
                  <SelectTrigger id="practice-company-source" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="saved" disabled={targets.length === 0}>
                      Saved target company
                    </SelectItem>
                    <SelectItem value="custom">Another company</SelectItem>
                  </SelectContent>
                </Select>
                <FieldDescription>
                  {targets.length
                    ? `${targets.length} saved target${targets.length === 1 ? "" : "s"} available.`
                    : "Add target companies from Jobs to reuse them here."}
                </FieldDescription>
              </Field>

              {companyMode === "saved" ? (
                <Field>
                  <FieldLabel htmlFor="practice-company">Target company</FieldLabel>
                  <Select value={companyId} onValueChange={chooseTarget}>
                    <SelectTrigger id="practice-company" className="w-full">
                      <SelectValue placeholder="Choose a company" />
                    </SelectTrigger>
                    <SelectContent>
                      {targets.map((target) => (
                        <SelectItem key={target.id} value={target.id}>
                          {target.companyName}
                          {target.role ? ` · ${target.role}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              ) : (
                <Field>
                  <FieldLabel htmlFor="practice-custom-company">Company name</FieldLabel>
                  <Input
                    id="practice-custom-company"
                    value={customCompany}
                    onChange={(event) => setCustomCompany(event.target.value)}
                    maxLength={120}
                    placeholder="e.g. Northwind"
                    autoComplete="off"
                  />
                </Field>
              )}

              <Field>
                <FieldLabel htmlFor="practice-role">Role</FieldLabel>
                <Input
                  id="practice-role"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  maxLength={120}
                  placeholder="e.g. Software engineer"
                  autoComplete="off"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="practice-assessment">Assessment</FieldLabel>
                <Select value={assessment} onValueChange={(value) => setAssessment(value as PracticeAssessment)}>
                  <SelectTrigger id="practice-assessment" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRACTICE_ASSESSMENTS.map((type) => (
                      <SelectItem key={type} value={type}>
                        {ASSESSMENT_LABEL[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="practice-topic">Focus topic</FieldLabel>
                <Select value={topicId} onValueChange={setTopicId}>
                  <SelectTrigger id="practice-topic" className="w-full">
                    <SelectValue placeholder="Choose a topic" />
                  </SelectTrigger>
                  <SelectContent>
                    {topics.map((topic) => (
                      <SelectItem key={topic.id} value={topic.id}>
                        {topic.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="practice-difficulty">Difficulty</FieldLabel>
                <Select value={difficulty} onValueChange={(value) => setDifficulty(value as PracticeDifficulty)}>
                  <SelectTrigger id="practice-difficulty" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRACTICE_DIFFICULTIES.map((level) => (
                      <SelectItem key={level} value={level}>
                        {DIFFICULTY_LABEL[level]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">Weak topics to include</p>
                  <p className="text-xs text-muted-foreground">
                    Up to six extra topics are mixed into the set and used for the next adaptive set.
                  </p>
                </div>
                {suggestedWeak.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setWeakTopicIds(suggestedWeak.map((topic) => topic.id))}
                  >
                    Use suggestions
                  </Button>
                )}
              </div>
              {suggestedWeak.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  No weak topics detected yet. They appear after roadmap checks or missed practice questions.
                </p>
              ) : (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {suggestedWeak.map((topic) => {
                    const checked = selectedWeak.includes(topic.id);
                    return (
                      <li key={topic.id}>
                        <label
                          className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm ${
                            checked ? "border-primary bg-primary/10" : "bg-muted/30"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleWeak(topic.id)}
                            className="accent-primary"
                          />
                          <span>{topic.name}</span>
                          <Badge variant="outline" className="text-[10px] font-normal">
                            {topic.reason}
                          </Badge>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-4">
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <SparklesIcon className="size-4" />
                {configured
                  ? "Verified questions first; AI fillers are labelled and checked before use."
                  : "AI fillers are unavailable here, so use a topic with enough verified questions."}
              </p>
              <Button type="submit" disabled={pending || !topicId || !activeCompany}>
                {pending ? "Preparing…" : "Start practice"}
                <PlayIcon />
              </Button>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </form>
        )}
      </CardContent>
    </Card>
  );
}
