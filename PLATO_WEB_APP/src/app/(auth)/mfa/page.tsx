import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { homeFor } from "@/lib/auth/access";
import { requireMfaPending } from "@/lib/auth/guards";
import { SignOutButton } from "@/components/sign-out-button";
import { AuthCardSkeleton } from "../_components/auth-card-skeleton";
import { MfaForm } from "./mfa-form";

export const metadata: Metadata = { title: "Two-step verification · PLATO" };

export default function MfaPage() {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <Mfa />
    </Suspense>
  );
}

async function Mfa() {
  const viewer = await requireMfaPending();
  if (viewer.aal === "aal2") redirect(homeFor(viewer));

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-xl">Two-step verification</CardTitle>
        <CardDescription>
          {viewer.accountType === "platform_admin"
            ? "Plato admin accounts must use an authenticator app."
            : "Protect your account with an authenticator app."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <MfaForm />
        <SignOutButton variant="ghost" className="w-full" />
      </CardContent>
    </Card>
  );
}
