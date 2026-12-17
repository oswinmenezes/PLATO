"use client";

import { FileTextIcon, GraduationCapIcon, SparklesIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TextAreaField } from "@/components/form-field";
import { Field, FieldLabel, FieldDescription } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { MAX_PDF_BYTES } from "@/modules/smart-practice/academic-schema";
import { PRACTICE_DIFFICULTIES } from "@/modules/smart-practice/schema";
import { startAcademicQuizAction } from "./academic-actions";

export function AcademicSetup({ configured }: { configured: boolean }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GraduationCapIcon className="size-5 text-primary" /> Build a custom quiz
        </CardTitle>
        <CardDescription>Type your topics, upload a PDF, or use both to create five multiple-choice questions with explanations.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-5" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          if ((file.current?.files?.[0]?.size ?? 0) > MAX_PDF_BYTES) {
            setError("Choose a PDF up to 4 MB.");
            return;
          }
          setError("");
          start(async () => {
            try {
              const result = await startAcademicQuizAction(form);
              if (!result.ok) return setError(result.message);
              router.push(`/student/practice/${result.runId}`);
            } catch {
              setError("Couldn’t send your request. Check your connection and try again.");
            }
          });
        }}>
          <TextAreaField name="instructions" label="Topics and questions"
            placeholder="Database systems — 3 questions on SQL joins and 2 on indexes. Include this question: When would a LEFT JOIN return more rows than an INNER JOIN?"
            className="min-h-28" maxLength={2000} disabled={pending}
            description="List topics, paste questions you want included, or describe the mix of questions you want." />
          <Field>
            <FieldLabel htmlFor="academic-pdf"><FileTextIcon className="size-4" /> Upload a PDF of topics, a syllabus or notes (optional)</FieldLabel>
            <div className="flex items-center gap-2">
              <Input type="file" id="academic-pdf" name="pdf" accept="application/pdf,.pdf" ref={file}
                disabled={pending} className="min-w-0 cursor-pointer"
                onChange={(event) => {
                  const selected = event.target.files?.[0];
                  setName(selected?.name ?? "");
                  setError(selected && selected.size > MAX_PDF_BYTES ? "Choose a PDF up to 4 MB." : "");
                }} />
              {name && <Button type="button" variant="ghost" size="icon" aria-label="Remove PDF" disabled={pending}
                onClick={() => { if (file.current) file.current.value = ""; setName(""); setError(""); }}>
                <XIcon />
              </Button>}
            </div>
            <FieldDescription>One PDF up to 4 MB. Gemini receives your material to write the quiz. PLATO saves the quiz and results without storing the PDF.</FieldDescription>
          </Field>
          <fieldset disabled={pending}>
            <legend className="mb-2 text-sm font-medium">Difficulty</legend>
            <div className="flex flex-wrap gap-2">
              {PRACTICE_DIFFICULTIES.map((level) => (
                <label key={level} className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm capitalize has-checked:border-primary has-checked:bg-primary/5">
                  <input type="radio" name="difficulty" value={level} defaultChecked={level === "medium"} className="accent-primary" />
                  {level}
                </label>
              ))}
            </div>
          </fieldset>
          {!configured && <p className="text-sm text-muted-foreground">Custom quizzes need a Gemini key on the server.</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={pending || !configured} className="self-start">
            {pending ? <Spinner /> : <SparklesIcon />} {pending ? "Creating quiz…" : "Create quiz"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
