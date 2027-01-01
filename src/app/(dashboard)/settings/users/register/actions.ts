"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth-session";
import { zodIssuesToFieldErrors } from "@/lib/validation";
import {
  canAssignRolesInBranch,
  canRegisterInBranch,
  canRegisterUsers,
} from "@/lib/rbac";
import { registerUserSchema } from "@/schemas/users/register-user.schema";
import {
  validateAssignedRegions,
  validateStudentLinks,
} from "@/services/users/user-management.service";
import {
  getAvailableBranches,
  submitUserRegistration,
} from "@/services/users/user-registration.service";
import type { ActionResult } from "@/types/action-result";
import type { UserManagementErrorCode } from "@/types/users/user-management.types";

/**
 * Server-side user registration action.
 * Enforces fail-closed auth, registration permission, organization identity,
 * branch/region scope, and approved role-assignment hierarchy before touching
 * the service boundary.
 */
export async function registerUserAction(
  raw: unknown,
): Promise<ActionResult<undefined, UserManagementErrorCode> & { loginId?: string }> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    };
  }
  if (!canRegisterUsers(user)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Only Super / Group Admin accounts can register users and assign roles.",
    };
  }
  if (!user.organizationId?.trim()) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }

  const parsed = registerUserSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted fields.",
      fieldErrors: zodIssuesToFieldErrors(parsed.error.issues),
    };
  }

  const branches = await getAvailableBranches();
  if (branches.length === 0) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message:
        "School branch data is unavailable because the backend is not connected yet. No account was created.",
    };
  }

  if (!canRegisterInBranch(user, parsed.data.branchId, branches)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to register users in the selected branch.",
      fieldErrors: {
        branchId: "Select a branch within your authorized scope.",
      },
    };
  }

  if (
    !canAssignRolesInBranch(
      user,
      parsed.data.roles,
      parsed.data.branchId,
      branches,
    )
  ) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message:
        "One or more selected roles cannot be assigned within this branch.",
      fieldErrors: {
        roles: "Select only roles you are authorized to assign in this branch.",
      },
    };
  }

  const linkCheck = await validateStudentLinks(user, parsed.data, branches);
  if (!linkCheck.ok) {
    return {
      ok: false,
      code: linkCheck.code,
      message: linkCheck.message,
      fieldErrors: linkCheck.fieldErrors,
    };
  }

  const regionCheck = await validateAssignedRegions(user, parsed.data);
  if (!regionCheck.ok) {
    return {
      ok: false,
      code: regionCheck.code,
      message: regionCheck.message,
      fieldErrors: regionCheck.fieldErrors,
    };
  }

  try {
    const result = await submitUserRegistration({
      ...parsed.data,
      assignedRegionIds: regionCheck.data,
      studentId: linkCheck.data.studentId,
      linkedStudentIds: linkCheck.data.linkedStudentIds,
    });
    if (result.ok) {
      revalidatePath("/settings/users");
    }
    return result;
  } catch {
    return {
      ok: false,
      message: "Could not register user. Please try again.",
    };
  }
}
