import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { homeFor } from "@/lib/auth/access";
import { requireSignedIn } from "@/lib/auth/guards";
import { AuthCardSkeleton } from "../_components/auth-card-skeleton";
import { ChooseRoleForm } from "./choose-role-form";

export const metadata: Metadata = { title: "Choose your role · PLATO" };

export default function ChooseRolePage() {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <ChooseRole />
    </Suspense>
  );
}

async function ChooseRole() {
  const viewer = await requireSignedIn();
  if (viewer.roleConfirmed) redirect(homeFor(viewer));

  return (
    <Card className="w-full max-w-md gap-6 p-0 ring-0">
      <CardHeader className="px-0 text-center">
        <CardTitle className="text-3xl font-semibold tracking-tight">Choose your account type</CardTitle>
        <CardDescription>You can only choose your account type once.</CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <ChooseRoleForm />
      </CardContent>
    </Card>
  );
}
