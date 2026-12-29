"use server";

import { revalidatePath } from "next/cache";

import { PERMISSIONS } from "@/constants/rbac";
import {
  canAssignRolesInBranch,
  canRegisterInBranch,
  canRegisterUsers,
} from "@/lib/rbac";
import { requirePermission } from "@/lib/route-guard";
import {
  resetUserPasswordSchema,
  updateUserSchema,
} from "@/schemas/users/manage-user.schema";
import {
  resetManagedUserPassword,
  setManagedUserActive,
  updateManagedUser,
} from "@/services/users/user-management.service";
import { getAvailableBranches } from "@/services/users/user-registration.service";
import type { ActionResult } from "@/types/action-result";

async function requireSuperAdmin() {
  const auth = await requirePermission(PERMISSIONS.USERS_REGISTER);
  if (!auth.ok) return auth;
  if (!canRegisterUsers(auth.user)) {
    return {
      ok: false as const,
      message: "Only Super / Group Admin accounts can manage users.",
    };
  }
  return auth;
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
): Promise<ActionResult> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = updateUserSchema.safeParse(raw);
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

  if (
    userId === auth.user.id &&
    !haveSameRoles(parsed.data.roles, auth.user.roles)
  ) {
    return {
      ok: false,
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
      message: "School branch data is unavailable because the backend is not connected yet.",
    };
  }
  if (!canRegisterInBranch(auth.user, parsed.data.branchId, branches)) {
    return {
      ok: false,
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
      message: "One or more selected roles cannot be assigned in this branch.",
      fieldErrors: {
        roles: "Select only roles you are authorized to assign.",
      },
    };
  }

  const result = await updateManagedUser(userId, parsed.data);
  if (result.ok) {
    revalidatePath("/settings/users");
    revalidatePath("/", "layout");
  }
  return result;
}

export async function resetUserPasswordAction(
  userId: string,
  raw: unknown,
): Promise<ActionResult> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = resetUserPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message: "Please fix the highlighted password fields.",
      fieldErrors,
    };
  }

  const result = await resetManagedUserPassword(userId, parsed.data.password);
  if (result.ok) {
    revalidatePath("/settings/users");
    revalidatePath("/", "layout");
  }
  return result;
}

export async function setUserActiveAction(
  userId: string,
  isActive: boolean,
): Promise<ActionResult> {
  const auth = await requireSuperAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  if (userId === auth.user.id && !isActive) {
    return {
      ok: false,
      message: "You cannot deactivate your own account.",
    };
  }

  const result = await setManagedUserActive(userId, isActive);
  if (result.ok) {
    revalidatePath("/settings/users");
    revalidatePath("/", "layout");
  }
  return result;
}
