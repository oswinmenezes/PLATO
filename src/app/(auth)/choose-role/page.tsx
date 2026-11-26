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
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">One more step</CardTitle>
        <CardDescription>
          Tell us who you are joining as. You can only choose this once.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChooseRoleForm />
      </CardContent>
    </Card>
  );
}
