"use client";

import { Eye, EyeOff, MailCheckIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState, useSyncExternalStore } from "react";
import { TextField } from "@/components/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
  const [showPassword, setShowPassword] = useState(false);
  const timezone = useBrowserTimezone();
  const err = state.fieldErrors ?? {};

  if (state.status === "success") {
    return (
      <section className="mx-auto flex max-w-sm flex-col items-center gap-4 text-center" role="status">
        <MailCheckIcon className="size-9" />
        <h1 className="text-3xl font-semibold tracking-tight">Check your email</h1>
        <p className="text-muted-foreground">{state.message}</p>
        <Button asChild variant="outline">
          <Link href="/login">Back to log in</Link>
        </Button>
      </section>
    );
  }

  return (
    <section className="flex w-full max-w-[26rem] flex-col gap-5">
      <header className="text-center">
        <h1 className="text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">Create your account</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Already have a PLATO account?{" "}
          <Link className="font-medium text-foreground underline underline-offset-4" href="/login">
            Log in
          </Link>
        </p>
      </header>
      {state.message && (
        <Alert variant="destructive">
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}
      <form action={action} noValidate>
        <input type="hidden" name="timezone" value={timezone} />
        <FieldGroup>
          <RoleChoice
            key={params.get("role")}
            defaultValue={state.values?.accountType ?? params.get("role") ?? undefined}
            error={err.accountType}
          />
          <TextField
            name="email"
            label="Email address"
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
            type={showPassword ? "text" : "password"}
            labelAside={
              <button
                type="button"
                aria-controls="f-password"
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                {showPassword ? "Hide" : "Show"}
                <span className="sr-only"> password</span>
              </button>
            }
            autoComplete="new-password"
            placeholder="Create a password"
            error={err.password}
            required
          />
          <Button type="submit" className="h-11 w-full" disabled={pending}>
            {pending && <Spinner />}
            {pending ? "Creating account…" : "Create account"}
          </Button>
        </FieldGroup>
      </form>
      <FieldSeparator>or</FieldSeparator>
      <div className="grid gap-2">
        <GoogleButton label="Sign up with Google" />
        <FieldDescription className="text-center">
          With Google, you’ll choose your account type after sign-in.
        </FieldDescription>
      </div>
    </section>
  );
}
