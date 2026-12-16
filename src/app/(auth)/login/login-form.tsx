"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { ArrowRightIcon, GraduationCapIcon } from "lucide-react";
import { TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldDescription, FieldGroup, FieldSeparator } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState } from "@/lib/forms";
import { signInAction } from "../actions";
import { GoogleButton } from "../_components/google-button";

const LINK_ERRORS: Record<string, string> = {
  link: "That link is invalid or has expired. Please log in or request a new one.",
};

export function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next");
  const linkError = LINK_ERRORS[params.get("error") ?? ""];
  const [state, action, pending] = useActionState(signInAction, initialFormState);
  const err = state.fieldErrors ?? {};

  return (
    <Card className="w-full max-w-md overflow-hidden border-foreground/10 p-0 shadow-sm">
      <div className="border-b bg-foreground px-6 py-7 text-background sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <div className="flex size-10 items-center justify-center rounded-xl bg-background text-foreground">
            <GraduationCapIcon className="size-5" />
          </div>
          <span className="font-mono text-[11px] tracking-[0.2em] text-background/60 uppercase">
            Sign in
          </span>
        </div>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight sm:text-4xl">
          Welcome back.
        </h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-background/70">
          Pick up where you left off — your plan, practice, and progress are waiting.
        </p>
      </div>

      <CardContent className="flex flex-col gap-6 px-6 py-6 sm:px-8 sm:py-7">
        {(state.message || linkError) && (
          <Alert variant="destructive">
            <AlertDescription>{state.message ?? linkError}</AlertDescription>
          </Alert>
        )}

        <form action={action} noValidate>
          {next && <input type="hidden" name="next" value={next} />}
          <FieldGroup>
            <TextField
              name="email"
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              defaultValue={state.values?.email}
              error={err.email}
              required
            />
            <TextField
              name="password"
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              error={err.password}
              required
            />
            <Button type="submit" className="w-full" size="lg" disabled={pending}>
              {pending ? <Spinner /> : <ArrowRightIcon />}
              Log in
            </Button>
          </FieldGroup>
        </form>

        <FieldSeparator>or continue with</FieldSeparator>
        <GoogleButton next={next} label="Google" />

        <FieldDescription className="text-center">
          New to PLATO?{" "}
          <Link href="/signup" className="font-medium text-foreground underline-offset-4 hover:underline">
            Create an account
          </Link>
        </FieldDescription>
      </CardContent>
    </Card>
  );
}
