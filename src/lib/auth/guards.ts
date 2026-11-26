import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getViewer as loadViewer } from "@/modules/identity/service";
import type { Viewer } from "@/modules/identity/types";
import { type AccessRequirement, decideAccess } from "./access";

/** The signed-in viewer for this request (deduplicated per render). */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  return loadViewer(supabase);
});

/**
 * For layouts and pages: redirects when the requirement is not met.
 * UX layer only. The database (RLS) is the real security boundary.
 */
export async function requireAccess(req: AccessRequirement = {}): Promise<Viewer> {
  const viewer = await getViewer();
  const decision = decideAccess(viewer, req);
  if (!decision.allow) redirect(decision.redirectTo);
  return viewer!;
}

export class AccessDeniedError extends Error {
  constructor(public readonly reason: string) {
    super("Access denied");
    this.name = "AccessDeniedError";
  }
}

/** For server actions and route handlers: throws instead of redirecting. */
export async function assertAccess(req: AccessRequirement = {}): Promise<Viewer> {
  const viewer = await getViewer();
  const decision = decideAccess(viewer, req);
  if (!decision.allow) throw new AccessDeniedError(decision.reason);
  return viewer!;
}

// Convenience guards per dashboard.
export const requireUser = () => requireAccess();
export const requireStudent = () => requireAccess({ accountTypes: ["student"] });
export const requireOrgStaff = (approved = true) =>
  requireAccess({ accountTypes: ["org_staff"], approved });
export const requireRegistrar = () =>
  requireAccess({ accountTypes: ["org_staff"], approved: true, orgRoles: ["registrar"] });
export const requireCompanyStaff = (approved = true) =>
  requireAccess({ accountTypes: ["company_staff"], approved });
export const requirePlatformAdmin = () =>
  requireAccess({ accountTypes: ["platform_admin"] });
