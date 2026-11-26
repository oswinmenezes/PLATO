"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-xl">Log in to PLATO</CardTitle>
        <CardDescription>Use your email and password, or Google.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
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
              error={err.password}
              required
            />
            <Button type="submit" className="w-full" disabled={pending}>
              {pending && <Spinner />}
              Log in
            </Button>
          </FieldGroup>
        </form>
        <FieldSeparator>or</FieldSeparator>
        <GoogleButton next={next} label="Continue with Google" />
        <FieldDescription className="text-center">
          New to PLATO? <Link href="/signup">Create an account</Link>
        </FieldDescription>
      </CardContent>
    </Card>
  );
}
