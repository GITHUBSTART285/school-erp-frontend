import { hasRole } from "@/lib/rbac";
import { DEMO_BRANCHES } from "@/schemas/students/student.schema";
import { isDevAuthEnabled } from "@/services/dev/dev-auth.store";
import { getDevBranchById } from "@/services/dev/dev-organization.store";
import type { Branch } from "@/types/organization/organization.types";
import type { AuthUser } from "@/types/rbac/rbac.types";
import type { Student, StudentBranch } from "@/types/students/student.types";
import {
  getParentsList as fetchParentsList,
  getStudentById as findStudentById,
  getStudentRegisters as fetchStudentRegisters,
  queryArchivedStudents as fetchArchivedStudents,
  queryStudents,
  type ParentSummary,
  type StudentPage,
  type StudentQuery,
  type StudentRegisterRow,
  type StudentScope,
  type StudentServiceResult,
} from "./students.service";

/**
 * Bridge mapping existing Students branch references to immutable Organization
 * Branch IDs in `dev-organization.store.ts` without duplicating the
 * Organization -> Region -> City -> Branch model.
 */
export const DEMO_BRANCH_TO_ORG_BRANCH_ID: Readonly<
  Record<StudentBranch, string>
> = {
  "Main Branch": "br-dev-001",
  "City Branch": "br-dev-002",
};

function getNormalizedOrgId(user: AuthUser): string {
  return typeof user.organizationId === "string"
    ? user.organizationId.trim()
    : "";
}

function getNormalizedRegionIds(user: AuthUser): Set<string> {
  return new Set(
    (user.assignedRegionIds ?? [])
      .map((id) => (typeof id === "string" ? id.trim() : ""))
      .filter(Boolean),
  );
}

export function getOrgBranchForStudentBranch(
  organizationId: string,
  studentBranch: StudentBranch,
): Branch | null {
  const orgBranchId = DEMO_BRANCH_TO_ORG_BRANCH_ID[studentBranch];
  if (!orgBranchId) return null;
  const branch = getDevBranchById(organizationId, orgBranchId);
  if (!branch || !branch.isActive) return null;
  return branch;
}

export function canRegionalHeadTransferBetween(
  user: AuthUser,
  sourceBranch: StudentBranch,
  targetBranch: StudentBranch,
): boolean {
  const organizationId = getNormalizedOrgId(user);
  const assignedRegions = getNormalizedRegionIds(user);
  if (!organizationId || assignedRegions.size === 0) return false;

  const source = getOrgBranchForStudentBranch(organizationId, sourceBranch);
  const target = getOrgBranchForStudentBranch(organizationId, targetBranch);
  if (!source || !target) return false;

  // Both branches must belong to the actor's assigned region(s), and
  // cross-region transfers can only be approved by SUPER_GROUP_ADMIN.
  return (
    source.regionId === target.regionId &&
    assignedRegions.has(source.regionId)
  );
}

export function getAuthorizedStudentBranches(user: AuthUser): StudentBranch[] {
  if (hasRole(user, "SUPER_GROUP_ADMIN")) {
    const allowed = new Set(user.authorizedBranchIds ?? []);
    return DEMO_BRANCHES.filter((branch) => allowed.has(branch));
  }
  if (hasRole(user, "CITY_REGIONAL_HEAD")) {
    const organizationId = getNormalizedOrgId(user);
    const assignedRegions = getNormalizedRegionIds(user);
    // Fail closed when organizationId or assignedRegionIds is missing/empty.
    if (!organizationId || assignedRegions.size === 0) {
      return [];
    }
    return DEMO_BRANCHES.filter((studentBranch) => {
      const orgBranch = getOrgBranchForStudentBranch(
        organizationId,
        studentBranch,
      );
      return Boolean(orgBranch && assignedRegions.has(orgBranch.regionId));
    });
  }
  if (user.branchId && DEMO_BRANCHES.includes(user.branchId as StudentBranch)) {
    return [user.branchId as StudentBranch];
  }
  return [];
}

export function getAllowedTransferTargets(
  user: AuthUser,
  sourceBranch: StudentBranch,
): StudentBranch[] {
  if (hasRole(user, "SUPER_GROUP_ADMIN")) {
    const allowed = new Set(user.authorizedBranchIds ?? []);
    if (!allowed.has(sourceBranch)) return [];
    return DEMO_BRANCHES.filter(
      (branch) => branch !== sourceBranch && allowed.has(branch),
    );
  }
  if (hasRole(user, "CITY_REGIONAL_HEAD")) {
    return DEMO_BRANCHES.filter(
      (branch) =>
        branch !== sourceBranch &&
        canRegionalHeadTransferBetween(user, sourceBranch, branch),
    );
  }
  return [];
}

export function resolveStudentScope(
  user: AuthUser | null,
  options?: { allowAllBranchesForLinkedAccess?: boolean },
): StudentServiceResult<StudentScope> {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message:
        "Student service is not connected yet. Demo storage is disabled in production.",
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
  const allowedBranches = options?.allowAllBranchesForLinkedAccess
    ? [...DEMO_BRANCHES]
    : getAuthorizedStudentBranches(user);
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
 * Shared `"use cache"` is intentionally bypassed for student queries so
 * organization- and branch-scoped records cannot be shared across tenants or
 * unauthorized branch scopes. Re-introduce caching only with verified
 * tenant/branch cache keys backed by the real API.
 */

export async function getStudents(
  query: StudentQuery,
  scope: StudentScope,
): Promise<StudentServiceResult<StudentPage>> {
  return queryStudents(query, scope);
}

export async function getStudentById(
  id: string,
  scope: StudentScope,
): Promise<StudentServiceResult<Student>> {
  return findStudentById(id, scope);
}

export async function getParentsList(
  scope: StudentScope,
): Promise<StudentServiceResult<ParentSummary[]>> {
  return fetchParentsList(scope);
}

export async function getStudentRegisters(
  branch: StudentBranch | undefined,
  scope: StudentScope,
): Promise<StudentServiceResult<StudentRegisterRow[]>> {
  return fetchStudentRegisters(branch, scope);
}

export async function getArchivedStudents(
  scope: StudentScope,
): Promise<StudentServiceResult<Student[]>> {
  return fetchArchivedStudents(scope);
}