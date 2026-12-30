import { getCurrentUser } from "@/lib/auth-session";
import {
  canRegisterInBranch,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
} from "@/lib/rbac";
import type { ActionResult } from "@/types/action-result";
import type {
  AuthUser,
  BranchRef,
  PermissionId,
} from "@/types/rbac/rbac.types";

export type GuardResult =
  | { ok: true; user: AuthUser }
  | Extract<ActionResult, { ok: false }>;

/**
 * Server-side authorization helpers for future protected routes and Server Actions.
 * Fails closed whenever `getCurrentUser()` returns `null`.
 */
export async function requireAuth(): Promise<GuardResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, message: "Authentication required." };
  }
  return { ok: true, user };
}

export async function requirePermission(
  permission: PermissionId,
): Promise<GuardResult> {
  const auth = await requireAuth();
  if (!auth.ok) return auth;
  if (!hasPermission(auth.user, permission)) {
    return {
      ok: false,
      message: "You do not have permission to perform this action.",
    };
  }
  return auth;
}

export async function requireAnyPermission(
  permissions: readonly PermissionId[],
): Promise<GuardResult> {
  const auth = await requireAuth();
  if (!auth.ok) return auth;
  if (!hasAnyPermission(auth.user, permissions)) {
    return {
      ok: false,
      message: "You do not have permission to perform this action.",
    };
  }
  return auth;
}

export async function requireAllPermissions(
  permissions: readonly PermissionId[],
): Promise<GuardResult> {
  const auth = await requireAuth();
  if (!auth.ok) return auth;
  if (!hasAllPermissions(auth.user, permissions)) {
    return {
      ok: false,
      message: "You do not have permission to perform this action.",
    };
  }
  return auth;
}

export async function requireRegisterInBranch(
  targetBranchId: string,
  branches: readonly BranchRef[],
): Promise<GuardResult> {
  const auth = await requireAuth();
  if (!auth.ok) return auth;
  if (!canRegisterInBranch(auth.user, targetBranchId, branches)) {
    return {
      ok: false,
      message: "You do not have permission to register users in this branch.",
    };
  }
  return auth;
}
