import { PERMISSIONS } from "@/constants/rbac";
import { hasAnyPermission, hasPermission, hasRole } from "@/lib/rbac";
import { DEMO_BRANCHES } from "@/schemas/students/student.schema";
import type { AuthUser } from "@/types/rbac/rbac.types";
import type { StudentBranch } from "@/types/students/student.types";

/**
 * Permissions allowing full or branch-scoped student management.
 * Safe for both client and server imports.
 */
export const STUDENTS_MANAGE_PERMISSIONS = [
  PERMISSIONS.STUDENTS_FULL_ACCESS,
  PERMISSIONS.STUDENTS_MANAGE,
] as const;

/**
 * Resolves a demo student branch value, falling back to the primary demo branch
 * when missing or unrecognized. Must not be used to bypass fail-closed auth checks.
 */
export function resolveStudentBranch(branch?: StudentBranch): StudentBranch {
  return branch && DEMO_BRANCHES.includes(branch) ? branch : DEMO_BRANCHES[0];
}

/**
 * Checks whether an authenticated user may manage student records in `branch`.
 * - SUPER_GROUP_ADMIN is restricted to `user.authorizedBranchIds`.
 * - Other roles with STUDENTS_MANAGE are restricted to their own valid `user.branchId`.
 */
export function canManageStudentBranch(
  user: AuthUser | null,
  branch: StudentBranch,
): boolean {
  if (!user || !hasAnyPermission(user, STUDENTS_MANAGE_PERMISSIONS)) {
    return false;
  }
  if (hasRole(user, "SUPER_GROUP_ADMIN")) {
    return (user.authorizedBranchIds ?? []).includes(branch);
  }
  if (hasPermission(user, PERMISSIONS.STUDENTS_MANAGE)) {
    return Boolean(
      user.branchId &&
        DEMO_BRANCHES.includes(user.branchId as StudentBranch) &&
        user.branchId === branch,
    );
  }
  return false;
}
