"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useActionState, useState } from "react";
import { TextAreaField, TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState, type FormState } from "@/lib/forms";

export type OrgEventFormDefaults = {
  title?: string;
  description?: string;
  kind?: string;
  mode?: string;
  location?: string;
  joinUrl?: string;
  startsAt?: string;
  endsAt?: string;
  registrationClosesAt?: string;
  submission?: string;
  minutes?: string;
  capacity?: string;
};

type MCQ = { prompt: string; options: string[]; correctIndex: number };

const KINDS = [
  { value: "mcq_contest", label: "Assessment (MCQ)", description: "Conducted on the PLATO platform. Add MCQ questions." },
  { value: "other", label: "Event listing", description: "Tech talk, workshop, hackathon announcement, etc." },
] as const;

function emptyQuestion(): MCQ {
  return { prompt: "", options: ["", "", "", ""], correctIndex: 0 };
}

export function OrgEventForm({
  action,
  defaults,
  tzLabel,
  isDraft,
  initialQuestions = [],
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  defaults: OrgEventFormDefaults;
  tzLabel: string;
  isDraft: boolean;
  initialQuestions?: MCQ[];
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const err = state.fieldErrors ?? {};
  const v = (k: keyof OrgEventFormDefaults) => state.values?.[k] ?? defaults[k] ?? "";
  const [mode, setMode] = useState(v("mode") || "online");
  const [kind, setKind] = useState(v("kind") || "other");
  const [submission, setSubmission] = useState(v("submission") || "anytime");
  const [questions, setQuestions] = useState<MCQ[]>(initialQuestions.length ? initialQuestions : [emptyQuestion()]);

  function setQ(i: number, patch: Partial<MCQ>) {
    setQuestions((prev) => prev.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));
  }
  function setOpt(qi: number, oi: number, value: string) {
    setQuestions((prev) => prev.map((q, idx) => {
      if (idx !== qi) return q;
      const options = [...q.options];
      options[oi] = value;
      return { ...q, options };
    }));
  }

  const questionsPayload = kind === "mcq_contest"
    ? JSON.stringify(questions.filter((q) => q.prompt.trim() || q.options.some((o) => o.trim())).map((q) => ({
        prompt: q.prompt,
        options: q.options.map((o) => o.trim()).filter(Boolean),
        correctIndex: q.options[q.correctIndex]?.trim() ? q.options.slice(0, q.correctIndex).filter(o => o.trim()).length : -1,
      })))
    : "[]";

  return (
    <form
      action={formAction}
      noValidate
      onResetCapture={(event) => {
        // React resets the form even when the action returns validation errors.
        // Keep uploads and stop Radix from restoring the original type and mode.
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="questionsJson" value={questionsPayload} />
      <FieldGroup>
        {state.message && (
          <Alert variant={state.status === "success" ? "default" : "destructive"}>
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        )}
        {state.status === "error" && !state.message && Object.keys(err).length > 0 && (
          <Alert variant="destructive">
            <AlertDescription>Please fix the highlighted fields.</AlertDescription>
          </Alert>
        )}

        <FieldSet>
          <FieldLegend variant="label">Type</FieldLegend>
          <RadioGroup value={kind} onValueChange={setKind} className="grid gap-2 sm:grid-cols-2">
            {KINDS.map((k) => (
              <FieldLabel key={k.value} htmlFor={`kind-${k.value}`}>
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>{k.label}</FieldTitle>
                    <FieldDescription>{k.description}</FieldDescription>
                  </FieldContent>
                  <RadioGroupItem value={k.value} id={`kind-${k.value}`} />
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>
        </FieldSet>

        <TextField name="title" label="Title" defaultValue={v("title")} error={err.title} required />
        <TextAreaField
          name="description"
          label="Description"
          rows={5}
          defaultValue={v("description")}
          error={err.description}
          description={kind === "mcq_contest" ? "What the assessment covers and instructions for students." : "What it is, who it is for, and what to prepare."}
        />

        <FieldSeparator />

        <FieldSet>
          <FieldLegend variant="label">When ({tzLabel})</FieldLegend>
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField name="startsAt" label="Starts" type="datetime-local" defaultValue={v("startsAt")} error={err.startsAt} required />
            <TextField name="endsAt" label="Ends" type="datetime-local" defaultValue={v("endsAt")} error={err.endsAt} required />
            <TextField name="registrationClosesAt" label="Registration closes" type="datetime-local" defaultValue={v("registrationClosesAt")} error={err.registrationClosesAt} required />
          </div>
        </FieldSet>

        <FieldSet>
          <FieldLegend variant="label">Where</FieldLegend>
          <RadioGroup value={mode} onValueChange={setMode} className="flex gap-6">
            {["online", "offline"].map((m) => (
              <Field key={m} orientation="horizontal" className="w-fit">
                <RadioGroupItem value={m} id={`mode-${m}`} />
                <FieldLabel htmlFor={`mode-${m}`} className="font-normal capitalize">{m}</FieldLabel>
              </Field>
            ))}
          </RadioGroup>
          <div className="grid gap-5 sm:grid-cols-2">
            {mode === "offline" && (
              <TextField name="location" label="Venue" defaultValue={v("location")} error={err.location} required />
            )}
            <TextField name="joinUrl" label="Join link (optional)" type="url" placeholder="https://" defaultValue={v("joinUrl")} error={err.joinUrl} description={kind === "mcq_contest" ? "Leave empty for platform assessments." : "Meeting / stream link."} />
            <TextField name="capacity" label="Capacity (optional)" inputMode="numeric" defaultValue={v("capacity")} error={err.capacity} description="Leave empty for unlimited." />
          </div>
        </FieldSet>

        {kind === "mcq_contest" && (
          <>
            <FieldSeparator />
            <FieldSet>
              <Label htmlFor="submission">When can students submit and leave?</Label>
              <select id="submission" name="submission" className="rounded-md border bg-background p-2 text-sm"
                value={submission} onChange={e => setSubmission(e.target.value)}>
                <option value="anytime">Any time after starting</option>
                <option value="minimum">After a minimum time</option>
                <option value="end">Only at the scheduled end</option>
              </select>
              {submission === "minimum" && <TextField name="minutes" label="Minimum minutes after starting"
                inputMode="numeric" defaultValue={v("minutes")} error={err.minutes} />}
              <p className="text-sm text-muted-foreground">The app stays in full screen until submission. At the scheduled end, the last saved answers are submitted automatically, even for late starts.</p>
            </FieldSet>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">MCQ questions</CardTitle>
                <CardDescription>
                  Enter questions and select each correct answer. To import a PDF, leave the manual questions blank.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <div className="grid gap-2">
                  <Label htmlFor="questionsPdf">Upload questions PDF (optional)</Label>
                  <Input id="questionsPdf" name="questionsPdf" type="file" accept="application/pdf" />
                  <p className="text-xs text-muted-foreground">
                    Use a PDF with selectable text (up to 5 MB). Number each question and include the answer, for example
                    “Q1. What is 2 + 2? A) 3 B) 4 Answer: B”.
                  </p>
                </div>

                <div className="flex flex-col gap-4">
                  {questions.map((q, qi) => (
                    <div key={qi} className="rounded-xl border p-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">Question {qi + 1}</p>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qi))} disabled={questions.length === 1}>
                          <Trash2Icon className="size-4" />
                          Remove
                        </Button>
                      </div>
                      <div className="grid gap-3">
                        <div className="grid gap-2">
                          <Label htmlFor={`q-${qi}-prompt`}>Question</Label>
                          <textarea id={`q-${qi}-prompt`} className="border-input bg-background min-h-20 w-full rounded-md border px-3 py-2 text-sm" value={q.prompt} onChange={(e) => setQ(qi, { prompt: e.target.value })} placeholder="Enter the question" />
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {q.options.map((opt, oi) => (
                            <div key={oi} className="grid gap-1.5">
                              <Label className="flex items-center gap-2">
                                <input type="radio" name={`q-${qi}-correct`} checked={q.correctIndex === oi} onChange={() => setQ(qi, { correctIndex: oi })} />
                                Option {String.fromCharCode(65 + oi)} {q.correctIndex === oi ? "(correct)" : ""}
                              </Label>
                              <Input id={`q-${qi}-o-${oi}`} aria-label={`Option ${String.fromCharCode(65 + oi)} text`} value={opt} onChange={(e) => setOpt(qi, oi, e.target.value)} placeholder={`Option ${String.fromCharCode(65 + oi)}`} />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <Button type="button" variant="outline" size="sm" onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}>
                    <PlusIcon className="size-4" />
                    Add question
                  </Button>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {state.status === "error" && (
          <p role="alert" className="text-sm text-destructive">
            {state.message || Object.values(err)[0] || "Check the highlighted fields."}
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          {isDraft && (
            <Button type="submit" name="intent" value="draft" variant="outline" disabled={pending}>
              {pending && <Spinner />}
              Save draft
            </Button>
          )}
          <Button type="submit" name="intent" value="publish" disabled={pending}>
            {pending && <Spinner />}
            {isDraft ? "Publish" : "Save changes"}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
