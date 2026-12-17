"use client";

import { FileCheck2Icon, UploadIcon } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { createClient } from "@/lib/supabase/client";
import { RESUME_MAX_BYTES } from "@/modules/recruitment/schemas";
import { saveResumeAction } from "../student/resume-actions";

/**
 * PDF resume (max 2 MB) into the private `resumes` bucket, in the student's own
 * folder. Old files are kept: applications keep pointing at the resume they
 * were sent with.
 */
export function ResumeUpload({
  userId,
  currentPath,
  onUploaded,
}: {
  userId: string;
  currentPath: string | null;
  onUploaded?: (path: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [path, setPath] = useState(currentPath);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function pick(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (file.type !== "application/pdf") return setError("Upload a PDF.");
    if (file.size > RESUME_MAX_BYTES) return setError("The PDF is larger than 2 MB.");
    start(async () => {
      const newPath = `${userId}/${crypto.randomUUID()}.pdf`;
      const up = await createClient().storage.from("resumes").upload(newPath, file, { contentType: "application/pdf" });
      if (up.error) return setError("Upload failed. Please try again.");
      const saved = await saveResumeAction(newPath);
      if (saved.status === "error") return setError(saved.message ?? "Could not save your resume.");
      setPath(newPath);
      onUploaded?.(newPath);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center">
        <span className="flex min-w-0 flex-1 items-center gap-2 text-sm">
          {path ? (
            <>
              <FileCheck2Icon className="size-4 shrink-0 text-primary" />
              <span className="truncate">Resume uploaded (PDF)</span>
            </>
          ) : (
            <span className="text-muted-foreground">No resume yet. PDF only, up to 2 MB.</span>
          )}
        </span>
        <input
          ref={input}
          type="file"
          accept="application/pdf"
          className="sr-only"
          aria-label="Choose a PDF resume"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => input.current?.click()}>
          {pending ? <Spinner /> : <UploadIcon />}
          {path ? "Replace" : "Upload PDF"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
