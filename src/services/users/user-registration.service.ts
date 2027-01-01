import type { RegisterUserInput } from "@/schemas/users/register-user.schema";
import {
  getDevBranches,
  isDevAuthEnabled,
  registerDevUser,
} from "@/services/dev/dev-auth.store";
import type { ActionResult } from "@/types/action-result";
import type { BranchRef } from "@/types/rbac/rbac.types";
import type { UserManagementErrorCode } from "@/types/users/user-management.types";

/**
 * Backend integration boundary for user registration.
 *
 * - Development (`NODE_ENV === "development"`): reuses existing `DEMO_BRANCHES`
 *   and stores salted scrypt-hashed accounts in the in-memory dev store.
 * - Production: returns `[]` and rejects submission until Spring Boot APIs exist.
 */
export async function getAvailableBranches(): Promise<BranchRef[]> {
  if (!isDevAuthEnabled()) return [];
  return getDevBranches();
}

export async function submitUserRegistration(
  input: RegisterUserInput,
): Promise<ActionResult<undefined, UserManagementErrorCode> & { loginId?: string }> {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      message:
        "User registration service is not connected yet. No account was created.",
    };
  }

  const result = registerDevUser({
    fullName: input.fullName,
    email: input.email,
    mobileNumber: input.mobileNumber,
    loginId: input.loginId,
    password: input.password,
    roles: input.roles,
    branchId: input.branchId,
    assignedRegionIds: input.assignedRegionIds,
    studentId: input.studentId,
    linkedStudentIds: input.linkedStudentIds,
  });

  if (!result.ok) {
    return {
      ok: false,
      message: result.message,
      fieldErrors: result.fieldErrors,
    };
  }

  return { ok: true, loginId: result.user.loginId };
}
