"use server";

import { revalidatePath } from "next/cache";

import { PERMISSIONS } from "@/constants/rbac";
import {
  canAssignRolesInBranch,
  canRegisterInBranch,
  canRegisterUsers,
} from "@/lib/rbac";
import { requirePermission } from "@/lib/route-guard";
import { registerUserSchema } from "@/schemas/users/register-user.schema";
import {
  getAvailableBranches,
  submitUserRegistration,
} from "@/services/users/user-registration.service";
import type { ActionResult } from "@/types/action-result";

/**
 * Server-side user registration action.
 * Enforces fail-closed auth, registration permission, branch/region scope,
 * and approved role-assignment hierarchy before touching the service boundary.
 */
export async function registerUserAction(
  raw: unknown,
): Promise<ActionResult & { loginId?: string }> {
  const auth = await requirePermission(PERMISSIONS.USERS_REGISTER);
  if (!auth.ok) {
    return { ok: false, message: auth.message };
  }
  if (!canRegisterUsers(auth.user)) {
    return {
      ok: false,
      message: "Only Super / Group Admin accounts can register users and assign roles.",
    };
  }

  const parsed = registerUserSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors,
    };
  }

  const branches = await getAvailableBranches();
  if (branches.length === 0) {
    return {
      ok: false,
      message:
        "School branch data is unavailable because the backend is not connected yet. No account was created.",
    };
  }

  if (!canRegisterInBranch(auth.user, parsed.data.branchId, branches)) {
    return {
      ok: false,
      message: "You are not authorized to register users in the selected branch.",
      fieldErrors: {
        branchId: "Select a branch within your authorized scope.",
      },
    };
  }

  if (
    !canAssignRolesInBranch(
      auth.user,
      parsed.data.roles,
      parsed.data.branchId,
      branches,
    )
  ) {
    return {
      ok: false,
      message:
        "One or more selected roles cannot be assigned within this branch.",
      fieldErrors: {
        roles: "Select only roles you are authorized to assign in this branch.",
      },
    };
  }

  try {
    const result = await submitUserRegistration(parsed.data);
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
