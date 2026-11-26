"use client";

import { SendIcon } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { TextAreaField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState } from "@/lib/forms";
import { ResumeUpload } from "../../../_components/resume-upload";
import { applyAction } from "../actions";

export function ApplyDialog({
  jobId,
  jobTitle,
  companyName,
  userId,
  resumePath,
}: {
  jobId: string;
  jobTitle: string;
  companyName: string;
  userId: string;
  resumePath: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [resume, setResume] = useState(resumePath);
  const [state, action, pending] = useActionState(applyAction, initialFormState);
  const handled = useRef(state);

  useEffect(() => {
    if (state !== handled.current && state.status === "success") {
      handled.current = state;
      toast.success(state.message);
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full">
          <SendIcon />
          Apply
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Apply: {jobTitle}</DialogTitle>
          <DialogDescription>{companyName} will see your application.</DialogDescription>
        </DialogHeader>
        <form action={action}>
          <input type="hidden" name="jobId" value={jobId} />
          <input type="hidden" name="resumePath" value={resume ?? ""} />
          <FieldGroup>
            {state.status === "error" && state.message && (
              <Alert variant="destructive">
                <AlertDescription>{state.message}</AlertDescription>
              </Alert>
            )}
            <Field>
              <FieldLabel>Resume</FieldLabel>
              <ResumeUpload userId={userId} currentPath={resume} onUploaded={setResume} />
            </Field>
            <TextAreaField
              name="coverNote"
              label="Note to the company (optional)"
              rows={3}
              maxLength={2000}
              defaultValue={state.values?.coverNote}
              error={state.fieldErrors?.coverNote}
            />
            <Field orientation="horizontal" data-invalid={state.fieldErrors?.consent ? true : undefined}>
              <Checkbox id="consent" name="consent" />
              <FieldLabel htmlFor="consent" className="font-normal leading-snug">
                I agree to share my profile, resume and verified academics with {companyName} for this
                and future applications to them. I can withdraw this consent later.
              </FieldLabel>
            </Field>
            {state.fieldErrors?.consent && <FieldError>{state.fieldErrors.consent}</FieldError>}
            <p className="text-xs text-muted-foreground">
              Your academics are sent exactly as verified. <Link href="/student/profile" className="underline">View them</Link>.
            </p>
            <DialogFooter>
              <Button type="submit" disabled={pending || !resume}>
                {pending ? <Spinner /> : <SendIcon />}
                Send application
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
