import { hasRole } from "@/lib/rbac";
import {
  academicYearSchema,
  branchPolicyOverrideSchema,
  centralSchoolSettingsSchema,
  updateCentralPolicySchema,
} from "@/schemas/settings/school-config.schema";
import { isDevAuthEnabled } from "@/services/dev/dev-auth.store";
import {
  activateDevAcademicYear,
  createDevAcademicYear,
  deleteDevBranchPolicyOverride,
  getDevSchoolConfig,
  lockDevAcademicYear,
  updateDevCentralPolicy,
  updateDevCentralSettings,
  upsertDevBranchPolicyOverride,
} from "@/services/dev/dev-school-config.store";
import type { OrganizationServiceResult } from "@/types/organization/organization.types";
import type { AuthUser } from "@/types/rbac/rbac.types";
import type {
  AcademicYear,
  BranchPolicyOverride,
  CentralPolicy,
  CentralSchoolSettings,
  SchoolConfigSnapshot,
} from "@/types/settings/school-config.types";

/**
 * API-ready service boundary for Central School Settings, Academic Years,
 * Central Policies, and Branch Policy Overrides.
 * Production mode strictly fails closed (`UNAVAILABLE`).
 */

function toFieldErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".");
    if (key && !(key in fieldErrors)) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

function authorizeConfigOwner(
  actor: AuthUser | null,
):
  | { ok: true; organizationId: string }
  | {
      ok: false;
      code: "UNAUTHENTICATED" | "FORBIDDEN" | "UNAVAILABLE";
      message: string;
    } {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "School configuration service is not connected yet.",
    };
  }
  if (!actor) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    };
  }
  if (!hasRole(actor, "SUPER_GROUP_ADMIN")) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Only Super / Group Admin accounts can manage school configuration.",
    };
  }
  const organizationId =
    typeof actor.organizationId === "string" ? actor.organizationId.trim() : "";
  if (!organizationId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }
  return { ok: true, organizationId };
}

export async function getSchoolConfig(
  actor: AuthUser | null,
): Promise<OrganizationServiceResult<SchoolConfigSnapshot>> {
  const auth = authorizeConfigOwner(actor);
  if (!auth.ok) return auth;
  const snapshot = getDevSchoolConfig(auth.organizationId);
  if (!snapshot) {
    return { ok: false, code: "NOT_FOUND", message: "School configuration not found." };
  }
  return { ok: true, data: snapshot };
}

export async function updateCentralSettings(
  actor: AuthUser | null,
  rawInput: unknown,
): Promise<OrganizationServiceResult<CentralSchoolSettings>> {
  const auth = authorizeConfigOwner(actor);
  if (!auth.ok) return auth;
  const parsed = centralSchoolSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted settings fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }
  return updateDevCentralSettings(auth.organizationId, parsed.data);
}

export async function createAcademicYear(
  actor: AuthUser | null,
  rawInput: unknown,
): Promise<OrganizationServiceResult<AcademicYear>> {
  const auth = authorizeConfigOwner(actor);
  if (!auth.ok) return auth;
  const parsed = academicYearSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted academic year fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }
  return createDevAcademicYear(auth.organizationId, parsed.data);
}

export async function activateAcademicYear(
  actor: AuthUser | null,
  academicYearId: string,
): Promise<OrganizationServiceResult<AcademicYear>> {
  const auth = authorizeConfigOwner(actor);
  if (!auth.ok) return auth;
  return activateDevAcademicYear(auth.organizationId, academicYearId);
}

export async function lockAcademicYear(
  actor: AuthUser | null,
  academicYearId: string,
): Promise<OrganizationServiceResult<AcademicYear>> {
  const auth = authorizeConfigOwner(actor);
  if (!auth.ok) return auth;
  return lockDevAcademicYear(auth.organizationId, academicYearId);
}

export async function updateCentralPolicy(
  actor: AuthUser | null,
  rawInput: unknown,
): Promise<OrganizationServiceResult<CentralPolicy>> {
  const auth = authorizeConfigOwner(actor);
  if (!auth.ok) return auth;
  const parsed = updateCentralPolicySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted policy fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }
  return updateDevCentralPolicy(auth.organizationId, parsed.data);
}

export async function upsertBranchPolicyOverride(
  actor: AuthUser | null,
  rawInput: unknown,
): Promise<OrganizationServiceResult<BranchPolicyOverride>> {
  const auth = authorizeConfigOwner(actor);
  if (!auth.ok) return auth;
  const parsed = branchPolicyOverrideSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted override fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }
  return upsertDevBranchPolicyOverride(auth.organizationId, parsed.data);
}

export async function removeBranchPolicyOverride(
  actor: AuthUser | null,
  overrideId: string,
): Promise<OrganizationServiceResult<{ id: string }>> {
  const auth = authorizeConfigOwner(actor);
  if (!auth.ok) return auth;
  return deleteDevBranchPolicyOverride(auth.organizationId, overrideId);
}
