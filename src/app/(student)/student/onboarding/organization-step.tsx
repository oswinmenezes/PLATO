"use client";

import { ArrowRightIcon, Building2Icon, KeyRoundIcon, UserRoundIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { cn } from "cn";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { DirectoryOrg } from "@/modules/student/service";
import { finishOnboardingAction, redeemForOrgAction } from "../actions";
import { OrgPicker } from "../../_components/org-picker";

type Choice = "member" | "independent" | null;

/** The whole of student onboarding: are you part of an organization? */
export function OrganizationStep({ orgs, linkedTo }: { orgs: DirectoryOrg[]; linkedTo: string | null }) {
  const [choice, setChoice] = useState<Choice>(null);
  const [org, setOrg] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<{ org?: string; code?: string; form?: string }>({});
  const [pending, start] = useTransition();
  const finish = () => start(async () => void (await finishOnboardingAction()));

  if (linkedTo) {
    return (
      <div className="flex flex-col gap-4">
        <Alert>
          <Building2Icon />
          <AlertDescription>
            You&apos;re linked to <span className="font-medium text-foreground">{linkedTo}</span> and your academics are verified.
          </AlertDescription>
        </Alert>
        <Button className="w-fit" onClick={finish} disabled={pending}>
          {pending ? <Spinner /> : <ArrowRightIcon />}
          Go to my dashboard
        </Button>
      </div>
    );
  }

  const option = (value: Exclude<Choice, null>, title: string, desc: string, Icon: typeof Building2Icon) => (
    <button
      type="button"
      role="radio"
      aria-checked={choice === value}
      onClick={() => setChoice(value)}
      className={cn(
        "flex flex-1 items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
        choice === value && "border-primary bg-primary/5",
      )}
    >
      <Icon className="mt-0.5 size-5 shrink-0 text-primary" />
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted-foreground">{desc}</span>
      </span>
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Are you part of an organization?" className="flex flex-col gap-2 sm:flex-row">
        {option("member", "Yes, I'm part of an organization", "Choose it and enter the join code it sent you.", Building2Icon)}
        {option("independent", "No affiliation", "Prepare on your own. You can join an organization later.", UserRoundIcon)}
      </div>

      {choice === "independent" && (
        <div className="flex flex-col gap-3 rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            You can browse jobs and practise right away. To apply, get your academics verified from your
            profile (upload a document), or add your organization&apos;s join code later.
          </p>
          <Button className="w-fit" onClick={finish} disabled={pending}>
            {pending ? <Spinner /> : <ArrowRightIcon />}
            Continue without an organization
          </Button>
        </div>
      )}

      {choice === "member" && (
        <form
          className="flex flex-col gap-4 rounded-lg border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            setErrors({});
            if (!org) return setErrors({ org: "Choose your organization." });
            start(async () => {
              const r = await redeemForOrgAction(org, code);
              if (r?.status === "error") {
                setErrors({ org: r.fieldErrors?.org, code: r.fieldErrors?.code, form: r.message });
              }
            });
          }}
        >
          <Field data-invalid={errors.org ? true : undefined}>
            <FieldLabel htmlFor="org-picker">Your organization</FieldLabel>
            <OrgPicker orgs={orgs} value={org} onChange={setOrg} invalid={Boolean(errors.org)} />
            {errors.org && <FieldError>{errors.org}</FieldError>}
          </Field>
          <Field data-invalid={errors.code ? true : undefined}>
            <FieldLabel htmlFor="join-code">Join code</FieldLabel>
            <Input
              id="join-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="XXXX-XXXX-XXXX-XXXX"
              autoComplete="off"
              spellCheck={false}
              className="font-mono uppercase"
              aria-invalid={errors.code ? true : undefined}
            />
            {errors.code ? (
              <FieldError>{errors.code}</FieldError>
            ) : (
              <FieldDescription>
                Your placement cell emails it to you. No code yet? Choose &quot;No affiliation&quot; and add it later from your profile.
              </FieldDescription>
            )}
          </Field>
          {errors.form && (
            <Alert variant="destructive">
              <AlertDescription>{errors.form}</AlertDescription>
            </Alert>
          )}
          <Button type="submit" className="w-fit" disabled={pending}>
            {pending ? <Spinner /> : <KeyRoundIcon />}
            Link and continue
          </Button>
        </form>
      )}
    </div>
  );
}
