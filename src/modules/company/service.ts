import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { DecisionInput } from "@/lib/schemas/request";
import type { CompanyRequestInput } from "./schemas";

type Client = SupabaseClient<Database>;
type CompanyRow = Database["public"]["Tables"]["companies"]["Row"];

export type CompanyRequest = Pick<
  CompanyRow,
  | "id" | "name" | "official_email" | "website" | "email_domain" | "status"
  | "rejection_reason" | "created_at" | "updated_at" | "verified_at"
> & {
  registration: { cin?: string; gstin?: string; city?: string; state?: string };
  contact: { name?: string; designation?: string; phone?: string };
};

const COLUMNS =
  "id, name, official_email, website, email_domain, status, rejection_reason, created_at, updated_at, verified_at, registration_details, contact_person";

type Selected = Omit<CompanyRequest, "registration" | "contact"> & Pick<CompanyRow, "registration_details" | "contact_person">;

function toRequest(row: Selected): CompanyRequest {
  const { registration_details, contact_person, ...rest } = row;
  return {
    ...rest,
    registration: (registration_details ?? {}) as CompanyRequest["registration"],
    contact: (contact_person ?? {}) as CompanyRequest["contact"],
  };
}

function toColumns(input: CompanyRequestInput) {
  const domain = input.emailDomain ?? input.officialEmail.split("@")[1];
  return {
    name: input.name,
    official_email: input.officialEmail,
    website: input.website ?? null,
    email_domain: domain,
    registration_details: {
      cin: input.cin,
      gstin: input.gstin,
      city: input.location.city,
      state: input.location.state,
    } as Json,
    contact_person: input.contact as unknown as Json,
  };
}

export async function getMyCompany(supabase: Client, userId: string): Promise<CompanyRequest | null> {
  const { data: member } = await supabase
    .from("company_members")
    .select("company_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (!member) return null;
  const { data } = await supabase.from("companies").select(COLUMNS).eq("id", member.company_id).maybeSingle();
  return data ? toRequest(data) : null;
}

export type SubmitResult = { ok: true } | { ok: false; message: string };

/** Create, or edit while pending/rejected (editing a rejected one resubmits it). */
export async function submitCompanyRequest(
  supabase: Client,
  userId: string,
  input: CompanyRequestInput,
): Promise<SubmitResult> {
  const existing = await getMyCompany(supabase, userId);

  if (!existing) {
    const { error } = await supabase.from("companies").insert({ ...toColumns(input), created_by: userId });
    return error ? { ok: false, message: "Could not submit the request. Please try again." } : { ok: true };
  }

  if (existing.status !== "pending" && existing.status !== "rejected") {
    return { ok: false, message: "This request can no longer be edited." };
  }
  const { data, error } = await supabase
    .from("companies")
    .update(toColumns(input))
    .eq("id", existing.id)
    .select("id");
  if (error || !data?.length) return { ok: false, message: "Could not update the request." };
  return { ok: true };
}

export async function listCompanyRequests(supabase: Client): Promise<CompanyRequest[]> {
  const { data } = await supabase.from("companies").select(COLUMNS).order("created_at", { ascending: false });
  return (data ?? []).map(toRequest);
}

export async function decideCompany(supabase: Client, input: DecisionInput): Promise<SubmitResult> {
  const { data, error } = await supabase
    .from("companies")
    .update({
      status: input.decision,
      rejection_reason: input.decision === "rejected" ? input.reason : null,
    })
    .eq("id", input.id)
    .select("id");
  if (error || !data?.length) return { ok: false, message: "Could not save the decision." };
  return { ok: true };
}
