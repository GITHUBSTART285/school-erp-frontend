"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth-session";
import {
  canAssignRolesInBranch,
  canRegisterInBranch,
  canRegisterUsers,
} from "@/lib/rbac";
import {
  resetUserPasswordSchema,
  updateUserSchema,
} from "@/schemas/users/manage-user.schema";
import {
  getManagedUserById,
  resetManagedUserPassword,
  setManagedUserActive,
  updateManagedUser,
  validateAssignedRegions,
  validateStudentLinks,
} from "@/services/users/user-management.service";
import { getAvailableBranches } from "@/services/users/user-registration.service";
import type { ActionResult } from "@/types/action-result";
import type { UserManagementErrorCode } from "@/types/users/user-management.types";

type UserActionResult = ActionResult & { code?: UserManagementErrorCode };

async function requireSuperAdmin() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false as const,
      code: "UNAUTHENTICATED" as const,
      message: "Authentication required.",
    };
  }
  if (!canRegisterUsers(user)) {
    return {
      ok: false as const,
      code: "FORBIDDEN" as const,
      message: "Only Super / Group Admin accounts can manage users.",
    };
  }
  if (!user.organizationId?.trim()) {
    return {
      ok: false as const,
      code: "FORBIDDEN" as const,
      message: "Organization identity is missing. Access denied.",
    };
  }
  return { ok: true as const, user };
}

function haveSameRoles(
  left: readonly string[],
  right: readonly string[],
): boolean {
  const a = Array.from(new Set(left)).sort();
  const b = Array.from(new Set(right)).sort();
  if (a.length !== b.length) return false;
  return a.every((role, index) => role === b[index]);
}

export async function updateUserAction(
  userId: string,
  raw: unknown,
): Promise<UserActionResult> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  const parsed = updateUserSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted fields.",
      fieldErrors,
    };
  }

  if (
    userId === auth.user.id &&
    !haveSameRoles(parsed.data.roles, auth.user.roles)
  ) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You cannot change your own assigned roles.",
      fieldErrors: {
        roles: "You cannot change your own assigned roles.",
      },
    };
  }

  const branches = await getAvailableBranches();
  if (branches.length === 0) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "School branch data is unavailable because the backend is not connected yet.",
    };
  }
  if (!canRegisterInBranch(auth.user, parsed.data.branchId, branches)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to assign this branch.",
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
      code: "FORBIDDEN",
      message: "One or more selected roles cannot be assigned in this branch.",
      fieldErrors: {
        roles: "Select only roles you are authorized to assign.",
      },
    };
  }

  const existing = await getManagedUserById(auth.user, userId);
  if (!existing.ok) {
    return {
      ok: false,
      code: existing.code,
      message: existing.message,
    };
  }

  const linkCheck = await validateStudentLinks(
    auth.user,
    { ...parsed.data, excludeUserId: userId },
    branches,
  );
  if (!linkCheck.ok) {
    return {
      ok: false,
      code: linkCheck.code,
      message: linkCheck.message,
      fieldErrors: linkCheck.fieldErrors,
    };
  }

  const regionCheck = await validateAssignedRegions(auth.user, parsed.data);
  if (!regionCheck.ok) {
    return {
      ok: false,
      code: regionCheck.code,
      message: regionCheck.message,
      fieldErrors: regionCheck.fieldErrors,
    };
  }

  const result = await updateManagedUser(auth.user, userId, {
    ...parsed.data,
    assignedRegionIds: regionCheck.data,
    studentId: linkCheck.data.studentId,
    linkedStudentIds: linkCheck.data.linkedStudentIds,
  });
  if (result.ok) {
    revalidatePath("/settings/users");
    revalidatePath("/", "layout");
    return { ok: true };
  }
  return {
    ok: false,
    code: result.code,
    message: result.message,
    fieldErrors: result.fieldErrors,
  };
}

export async function resetUserPasswordAction(
  userId: string,
  raw: unknown,
): Promise<UserActionResult> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  const parsed = resetUserPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted password fields.",
      fieldErrors,
    };
  }

  const result = await resetManagedUserPassword(
    auth.user,
    userId,
    parsed.data.password,
  );
  if (result.ok) {
    revalidatePath("/settings/users");
    revalidatePath("/", "layout");
    return { ok: true };
  }
  return { ok: false, code: result.code, message: result.message };
}

export async function setUserActiveAction(
  userId: string,
  isActive: boolean,
): Promise<UserActionResult> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  if (userId === auth.user.id && !isActive) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You cannot deactivate your own account.",
    };
  }

  const branches = isActive ? await getAvailableBranches() : undefined;
  const result = await setManagedUserActive(
    auth.user,
    userId,
    isActive,
    branches,
  );
  if (result.ok) {
    revalidatePath("/settings/users");
    revalidatePath("/", "layout");
    return { ok: true };
  }
  return { ok: false, code: result.code, message: result.message };
}
