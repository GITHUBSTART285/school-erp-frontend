import { isDevAuthEnabled } from "@/services/dev/dev-auth.store";
import { getAuthorizedStudentBranches } from "@/services/students/students.queries";
import type { AdmissionEnquiry } from "@/types/admissions/admission.types";
import type { AuthUser } from "@/types/rbac/rbac.types";
import {
  getAdmissionById as findAdmissionById,
  queryAdmissions,
  type AdmissionPage,
  type AdmissionQuery,
  type AdmissionScope,
  type AdmissionServiceResult,
} from "./admissions.service";

export function resolveAdmissionScope(
  user: AuthUser | null,
): AdmissionServiceResult<AdmissionScope> {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message:
        "Admissions service is not connected yet. Demo storage is disabled in production.",
    };
  }
  if (!user) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    };
  }
  const organizationId =
    typeof user.organizationId === "string" ? user.organizationId.trim() : "";
  if (!organizationId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }
  // Reuses the existing branch/region scope resolution without duplicating rules:
  // - SUPER_GROUP_ADMIN: authorizedBranchIds
  // - CITY_REGIONAL_HEAD: assignedRegionIds (fails closed when missing/empty)
  // - SCHOOL_ADMIN / others: own branchId
  const allowedBranches = getAuthorizedStudentBranches(user);
  if (allowedBranches.length === 0) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "No authorized branches are assigned to your account.",
    };
  }
  return { ok: true, data: { organizationId, allowedBranches } };
}

/**
 * Shared `"use cache"` is intentionally removed for Admissions queries so
 * organization- and branch-scoped records cannot be cached across tenants,
 * roles, or unauthorized branch scopes.
 */

export async function getAdmissions(
  query: AdmissionQuery,
  scope: AdmissionScope,
): Promise<AdmissionServiceResult<AdmissionPage>> {
  return queryAdmissions(query, scope);
}

export async function getAdmissionById(
  id: string,
  scope: AdmissionScope,
): Promise<AdmissionServiceResult<AdmissionEnquiry>> {
  return findAdmissionById(id, scope);
}
