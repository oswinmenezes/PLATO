import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStaffAccount } from "@/lib/auth/guards";
import { AUTH_ROUTES, HOME_BY_ACCOUNT_TYPE } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";
import { getMyCompany } from "@/modules/company/service";
import { getMyInvites, getMyOrganization } from "@/modules/org/service";
import { AuthCardSkeleton } from "../_components/auth-card-skeleton";
import { InviteOffers } from "../_components/invite-offers";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { ChevronDownIcon } from "lucide-react";
import { RequestForm, type RequestDefaults } from "./request-form";

export const metadata: Metadata = { title: "Verification request · PLATO" };

export default function RequestPage() {
  return (
    <Suspense fallback={<AuthCardSkeleton wide />}>
      <Request />
    </Suspense>
  );
}

async function Request() {
  const viewer = await requireStaffAccount();
  const supabase = await createClient();
  const isOrg = viewer.accountType === "org_staff";

  let defaults: RequestDefaults = {};
  let status: string | null = null;
  let reason: string | null = null;

  if (isOrg) {
    const org = await getMyOrganization(supabase, viewer.userId);
    if (org) {
      status = org.status;
      reason = org.rejection_reason;
      defaults = {
        name: org.name,
        officialEmail: org.official_email,
        website: org.registration.website,
        university: org.registration.university,
        aisheCode: org.registration.aishe_code,
        "location.city": org.registration.city,
        "location.state": org.registration.state,
        "contact.name": org.contact.name,
        "contact.designation": org.contact.designation,
        "contact.phone": org.contact.phone,
      };
    }
  } else {
    const company = await getMyCompany(supabase, viewer.userId);
    if (company) {
      status = company.status;
      reason = company.rejection_reason;
      defaults = {
        name: company.name,
        officialEmail: company.official_email,
        website: company.website ?? undefined,
        emailDomain: company.email_domain ?? undefined,
        cin: company.registration.cin,
        gstin: company.registration.gstin,
        "location.city": company.registration.city,
        "location.state": company.registration.state,
        "contact.name": company.contact.name,
        "contact.designation": company.contact.designation,
        "contact.phone": company.contact.phone,
      };
    }
  }

  if (status === "approved") redirect(HOME_BY_ACCOUNT_TYPE[viewer.accountType]);
  const invites = isOrg ? await getMyInvites(supabase) : [];
  if (status === "suspended") redirect(AUTH_ROUTES.pendingVerification);

  const noun = isOrg ? "organization" : "company";
  return (
    <Card className="w-full max-w-2xl gap-8 p-0 ring-0">
      <CardHeader className="gap-3 px-0">
        <CardTitle className="text-3xl font-semibold tracking-tight">
          {invites.length > 0
            ? "Join your organization"
            : status
              ? `Edit your ${noun} request`
              : `Register your ${noun}`}
        </CardTitle>
        <CardDescription>
          {invites.length > 0
            ? "Your registrar invited this email address. Accept to join their team."
            : `PLATO reviews each ${noun} before it can add ${isOrg ? "staff or students" : "staff or jobs"}. You can log in and see the status while you wait.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6 px-0">
        {invites.length > 0 ? (
          <>
            <InviteOffers invites={invites} />
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="w-fit text-muted-foreground">
                  Register a new organization instead
                  <ChevronDownIcon />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-4">
                <RequestForm kind="org" defaults={defaults} isEdit={status !== null} />
              </CollapsibleContent>
            </Collapsible>
          </>
        ) : (
          <>
            {isOrg && !status && (
              <Alert>
                <AlertTitle>Joining an existing organization?</AlertTitle>
                <AlertDescription>
                  Ask your registrar to invite this email address. The invite will appear right here.
                </AlertDescription>
              </Alert>
            )}
            {status === "rejected" && reason && (
              <Alert variant="destructive">
                <AlertTitle>Your last request was not approved</AlertTitle>
                <AlertDescription>{reason}</AlertDescription>
              </Alert>
            )}
            <RequestForm kind={isOrg ? "org" : "company"} defaults={defaults} isEdit={status !== null} />
          </>
        )}
      </CardContent>
    </Card>
  );
}
