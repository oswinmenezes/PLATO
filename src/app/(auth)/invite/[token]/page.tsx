import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getViewer } from "@/lib/auth/guards";
import { AuthCardSkeleton } from "../../_components/auth-card-skeleton";
import { AcceptForm } from "./accept-form";

export const metadata: Metadata = { title: "Organization invite · PLATO" };

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <Invite params={params} />
    </Suspense>
  );
}

async function Invite({ params }: Pick<PageProps<"/invite/[token]">, "params">) {
  const { token } = await params;
  const viewer = await getViewer();
  const here = `/invite/${token}`;
  if (!viewer) redirect(`/login?next=${encodeURIComponent(here)}`);

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">Join your organization on PLATO</CardTitle>
        <CardDescription>
          {viewer.accountType === "org_staff"
            ? `Signed in as ${viewer.email}. The invite must have been sent to this address.`
            : "Invites are for college staff accounts. Log out and sign up as College with the invited email."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {viewer.accountType === "org_staff" ? (
          viewer.org ? (
            <p className="text-sm text-muted-foreground">Your account already belongs to a college.</p>
          ) : (
            <AcceptForm token={token} />
          )
        ) : (
          <Button asChild variant="outline">
            <Link href="/signup?role=org_staff">Sign up as College</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
