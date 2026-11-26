"use client";

import { MailCheckIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useSyncExternalStore } from "react";
import { TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldDescription, FieldGroup, FieldSeparator } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { initialFormState } from "@/lib/forms";
import { signUpAction } from "../actions";
import { GoogleButton } from "../_components/google-button";
import { RoleChoice } from "../_components/role-choice";

const noop = () => () => {};
/** The browser's IANA timezone (server snapshot: none). */
function useBrowserTimezone() {
  return useSyncExternalStore(
    noop,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "",
  );
}

export function SignupForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState(signUpAction, initialFormState);
  const timezone = useBrowserTimezone();
  const err = state.fieldErrors ?? {};

  if (state.status === "success") {
    return (
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center">
          <span className="mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MailCheckIcon className="size-6" />
          </span>
          <CardTitle className="text-xl">Check your email</CardTitle>
          <CardDescription>{state.message}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline" className="w-full">
            <Link href="/login">Back to log in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">Create your PLATO account</CardTitle>
        <CardDescription>
          Colleges and companies send a short verification request after signing up.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {state.message && (
          <Alert variant="destructive">
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        )}
        <form action={action} noValidate>
          <input type="hidden" name="timezone" value={timezone} />
          <FieldGroup>
            <RoleChoice
              defaultValue={state.values?.accountType ?? params.get("role") ?? undefined}
              error={err.accountType}
            />
            <TextField
              name="displayName"
              label="Your name"
              autoComplete="name"
              defaultValue={state.values?.displayName}
              error={err.displayName}
              required
            />
            <TextField
              name="email"
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              defaultValue={state.values?.email}
              error={err.email}
              description="Students can use any email, including a personal one."
              required
            />
            <TextField
              name="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              error={err.password}
              description="At least 8 characters."
              required
            />
            <Button type="submit" className="w-full" disabled={pending}>
              {pending && <Spinner />}
              Create account
            </Button>
          </FieldGroup>
        </form>
        <FieldSeparator>or</FieldSeparator>
        <div className="flex flex-col gap-2">
          <GoogleButton label="Sign up with Google" />
          <FieldDescription className="text-center">
            With Google you choose student, college or company on the next screen.
          </FieldDescription>
        </div>
        <FieldDescription className="text-center">
          Already have an account? <Link href="/login">Log in</Link>
        </FieldDescription>
      </CardContent>
    </Card>
  );
}
