"use client";

import { FileUpIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { createClient } from "@/lib/supabase/client";
import { DOCUMENT_MAX_BYTES, DOCUMENT_MIME_TYPES, DOCUMENT_TYPES } from "@/modules/student/schemas";
import { submitDocumentAction } from "../actions";

const EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

/**
 * Uploads straight to the private bucket (RLS: only into the student's own
 * folder), then asks the server to submit it for review.
 */
export function DocumentUpload({ userId }: { userId: string }) {
  const [docType, setDocType] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function pick(f: File | null) {
    setError(null);
    if (f && !(DOCUMENT_MIME_TYPES as readonly string[]).includes(f.type)) {
      setFile(null);
      return setError("Upload a PDF, JPG or PNG.");
    }
    if (f && f.size > DOCUMENT_MAX_BYTES) {
      setFile(null);
      return setError("The file is larger than 5 MB.");
    }
    setFile(f);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!docType || !file) return setError("Choose the document type and a file.");
    startTransition(async () => {
      const supabase = createClient();
      const path = `${userId}/${crypto.randomUUID()}.${EXT[file.type]}`;
      const up = await supabase.storage.from("verification-docs").upload(path, file, { contentType: file.type });
      if (up.error) return setError("Upload failed. Please try again.");
      const res = await submitDocumentAction({ docType, storagePath: path });
      if (res.status === "error") return setError(res.message ?? "Could not submit the document.");
      setDone(res.message ?? "Submitted.");
    });
  }

  if (done) {
    return (
      <Alert>
        <AlertDescription>{done}</AlertDescription>
      </Alert>
    );
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="doc-type">Document type</FieldLabel>
            <Select value={docType} onValueChange={setDocType}>
              <SelectTrigger id="doc-type" className="w-full">
                <SelectValue placeholder="Choose a document" />
              </SelectTrigger>
              <SelectContent>
                {DOCUMENT_TYPES.map((d) => (
                  <SelectItem key={d.value} value={d.value}>
                    {d.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="doc-file">File</FieldLabel>
            <Input
              id="doc-file"
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={(e) => pick(e.target.files?.[0] ?? null)}
            />
            <FieldDescription>PDF, JPG or PNG, up to 5 MB. Only you and Plato admins can see it.</FieldDescription>
          </Field>
        </div>
        {error && <FieldError>{error}</FieldError>}
        <Button type="submit" className="w-full sm:w-fit" disabled={pending}>
          {pending ? <Spinner /> : <FileUpIcon />}
          Submit for verification
        </Button>
      </FieldGroup>
    </form>
  );
}
