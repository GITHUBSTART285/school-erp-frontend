"use client";

import {
  canRegisterUsers,
  getUserPermissions,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  hasRole,
} from "@/lib/rbac";
import { useRbacContext } from "@/providers/rbac-provider";
import type { AuthUser, PermissionId, RoleId } from "@/types/rbac/rbac.types";

export function useCurrentUser(): AuthUser | null {
  return useRbacContext().user;
}

export function usePermission(permission: PermissionId): boolean {
  const user = useCurrentUser();
  return hasPermission(user, permission);
}

export function useAnyPermission(permissions: readonly PermissionId[]): boolean {
  const user = useCurrentUser();
  return hasAnyPermission(user, permissions);
}

export function useAllPermissions(permissions: readonly PermissionId[]): boolean {
  const user = useCurrentUser();
  return hasAllPermissions(user, permissions);
}

export function useRole(role: RoleId): boolean {
  const user = useCurrentUser();
  return hasRole(user, role);
}

export function useUserPermissions(): ReadonlySet<PermissionId> {
  const user = useCurrentUser();
  return getUserPermissions(user);
}

export function useCanRegisterUsers(): boolean {
  const user = useCurrentUser();
  return canRegisterUsers(user);
}
