"use client";

import { ArrowLeftIcon, MicIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { AiGeneratedBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { TextAreaField, TextField } from "@/components/form-field";
import {
  DURATION_OPTIONS,
  INTERVIEW_TYPES,
  type DurationMinutes,
  type InterviewType,
} from "@/modules/ai/voice-interview-schema";
import { createVoiceInterviewAction } from "../actions";

const TYPE_LABEL: Record<InterviewType, string> = {
  technical: "Technical",
  hr: "HR",
  behavioral: "Behavioral",
  domain: "Domain",
  resume: "Resume",
  company: "Company",
};

const CONTEXT_LIMIT = 1500;

/** Setup for a live voice interview: what it is about and how long it lasts. */
export function NewInterviewForm({ configured, suggestedContext }: { configured: boolean; suggestedContext: string }) {
  const router = useRouter();
  const [interviewType, setInterviewType] = useState<InterviewType>("technical");
  const [durationMinutes, setDurationMinutes] = useState<DurationMinutes>(10);
  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [context, setContext] = useState(suggestedContext);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    start(async () => {
      const result = await createVoiceInterviewAction({ interviewType, role, company, context, durationMinutes });
      if (!result.ok) {
        setError(result.message);
        toast.error(result.message);
        return;
      }
      router.push(`/student/interviews/${result.sessionId}`);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          Interview setup
          <AiGeneratedBadge />
        </CardTitle>
        <CardDescription>
          An AI interviewer asks you questions out loud and you answer by speaking. Practice only: it never predicts
          real interview questions.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex flex-col gap-6">
          <TextAreaField
            name="context"
            label="What is this interview for?"
            placeholder="e.g. Campus placement interview for a software engineer role at a product company. Ask about my React chat app project and basic DSA."
            rows={4}
            maxLength={CONTEXT_LIMIT}
            value={context}
            onChange={(event) => setContext(event.target.value)}
            description={`The interviewer follows this. ${context.length}/${CONTEXT_LIMIT} characters.`}
            required
            minLength={10}
          />

          <Field>
            <FieldLabel>Interview type</FieldLabel>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {INTERVIEW_TYPES.map((type) => (
                <Button
                  key={type}
                  type="button"
                  variant={interviewType === type ? "default" : "outline"}
                  aria-pressed={interviewType === type}
                  onClick={() => setInterviewType(type)}
                >
                  {TYPE_LABEL[type]}
                </Button>
              ))}
            </div>
          </Field>

          <Field>
            <FieldLabel>Length</FieldLabel>
            <FieldDescription>The interview ends on its own when time is up. You can also end it early.</FieldDescription>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {DURATION_OPTIONS.map((minutes) => (
                <Button
                  key={minutes}
                  type="button"
                  variant={durationMinutes === minutes ? "default" : "outline"}
                  aria-pressed={durationMinutes === minutes}
                  onClick={() => setDurationMinutes(minutes)}
                  className="tabular-nums"
                >
                  {minutes} min
                </Button>
              ))}
            </div>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              name="role"
              label="Target role"
              placeholder="e.g. Frontend engineer"
              maxLength={120}
              value={role}
              onChange={(event) => setRole(event.target.value)}
              description="Optional."
            />
            <TextField
              name="company"
              label="Target company"
              placeholder="e.g. Infosys"
              maxLength={120}
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              description="Optional. No company questions are looked up or scraped."
            />
          </div>

          {!configured && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              Voice interviews need a Gemini key on the server. Ask your administrator to set GEMINI_API_KEY.
            </p>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={pending || !configured}>
              <MicIcon />
              {pending ? "Setting up…" : "Continue to interview"}
            </Button>
            <Button asChild type="button" variant="ghost">
              <Link href="/student/interviews">
                <ArrowLeftIcon />
                Back
              </Link>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
