import { CircleXIcon, ClockIcon, BanIcon, PencilIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignOutButton } from "@/components/sign-out-button";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStaffAccount } from "@/lib/auth/guards";
import { AUTH_ROUTES, HOME_BY_ACCOUNT_TYPE } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";
import { getMyCompany } from "@/modules/company/service";
import { getMyInvites, getMyOrganization } from "@/modules/org/service";
import { InviteOffers } from "../_components/invite-offers";
import { AuthCardSkeleton } from "../_components/auth-card-skeleton";

export const metadata: Metadata = { title: "Verification status · PLATO" };

export default function PendingVerificationPage() {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <Pending />
    </Suspense>
  );
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

async function Pending() {
  const viewer = await requireStaffAccount();
  const supabase = await createClient();
  const isOrg = viewer.accountType === "org_staff";
  const entity = isOrg
    ? await getMyOrganization(supabase, viewer.userId)
    : await getMyCompany(supabase, viewer.userId);

  if (!entity) redirect(AUTH_ROUTES.submitRequest);
  if (entity.status === "approved") redirect(HOME_BY_ACCOUNT_TYPE[viewer.accountType]);

  const canEdit = entity.status === "pending" || entity.status === "rejected";
  const invites = isOrg && canEdit ? await getMyInvites(supabase) : [];
  const isRegistrarOrAdmin = isOrg ? viewer.org?.role === "registrar" : viewer.company?.role === "admin";

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-xl">{entity.name}</CardTitle>
          <StatusBadge status={entity.status} />
        </div>
        <CardDescription>Submitted {dateFmt.format(new Date(entity.created_at))}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {invites.length > 0 && <InviteOffers invites={invites} />}
        {entity.status === "pending" && (
          <Alert>
            <ClockIcon />
            <AlertTitle>Waiting for verification</AlertTitle>
            <AlertDescription>
              A Plato admin will review your request. Until then you can&apos;t add{" "}
              {isOrg ? "staff or students" : "staff or jobs"}. You can still edit the details.
            </AlertDescription>
          </Alert>
        )}
        {entity.status === "rejected" && (
          <Alert variant="destructive">
            <CircleXIcon />
            <AlertTitle>Not approved</AlertTitle>
            <AlertDescription>
              {entity.rejection_reason ?? "No reason was given."} Update your details and resubmit.
            </AlertDescription>
          </Alert>
        )}
        {entity.status === "suspended" && (
          <Alert variant="destructive">
            <BanIcon />
            <AlertTitle>Account suspended</AlertTitle>
            <AlertDescription>
              {entity.rejection_reason ?? "Please contact the Plato team."}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
      <CardFooter className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <SignOutButton variant="ghost" className="w-full sm:w-auto" />
        {canEdit && isRegistrarOrAdmin && (
          <Button asChild className="w-full sm:w-auto">
            <Link href={AUTH_ROUTES.submitRequest}>
              <PencilIcon />
              {entity.status === "rejected" ? "Edit and resubmit" : "Edit request"}
            </Link>
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
