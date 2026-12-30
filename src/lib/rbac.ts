import {
  ALL_PERMISSIONS,
  ASSIGNABLE_ROLES_BY_REGISTRANT,
  PERMISSIONS,
  ROLES,
  ROLE_IDS,
  ROLE_PERMISSIONS,
} from "@/constants/rbac";
import type {
  AuthUser,
  BranchRef,
  PermissionId,
  RoleId,
} from "@/types/rbac/rbac.types";

/**
 * Computes effective permissions across all roles assigned to a user.
 * Fails closed: returns an empty set when `user` is null or has no roles.
 */
export function getUserPermissions(user: AuthUser | null): ReadonlySet<PermissionId> {
  if (!user || !Array.isArray(user.roles) || user.roles.length === 0) {
    return new Set();
  }

  const effective = new Set<PermissionId>();
  const roles = user.roles as readonly RoleId[];
  for (const roleId of roles) {
    if (roleId === "SUPER_GROUP_ADMIN") {
      for (const permission of ALL_PERMISSIONS) {
        effective.add(permission);
      }
      continue;
    }
    const granted = ROLE_PERMISSIONS[roleId];
    if (!granted) continue;
    for (const permission of granted) {
      effective.add(permission);
    }
  }

  return effective;
}

export function hasRole(user: AuthUser | null, role: RoleId): boolean {
  if (!user || !Array.isArray(user.roles)) return false;
  return user.roles.includes(role);
}

export function hasPermission(
  user: AuthUser | null,
  permission: PermissionId,
): boolean {
  if (!user) return false;
  return getUserPermissions(user).has(permission);
}

export function hasAnyPermission(
  user: AuthUser | null,
  permissions: readonly PermissionId[],
): boolean {
  if (!user || permissions.length === 0) return false;
  const effective = getUserPermissions(user);
  return permissions.some((permission) => effective.has(permission));
}

export function hasAllPermissions(
  user: AuthUser | null,
  permissions: readonly PermissionId[],
): boolean {
  if (!user || permissions.length === 0) return false;
  const effective = getUserPermissions(user);
  return permissions.every((permission) => effective.has(permission));
}

export function canRegisterUsers(user: AuthUser | null): boolean {
  if (!user) return false;
  return (
    hasRole(user, "SUPER_GROUP_ADMIN") &&
    hasPermission(user, PERMISSIONS.USERS_REGISTER)
  );
}

/**
 * Resolves the branches in which `user` is allowed to register users.
 * ONLY `SUPER_GROUP_ADMIN` can register users, strictly within `user.authorizedBranchIds`.
 * Fails closed when `user` is null, lacks `SUPER_GROUP_ADMIN`, or has no authorized branches.
 */
export function getRegisterableBranches(
  user: AuthUser | null,
  branches: readonly BranchRef[],
): BranchRef[] {
  if (!user || branches.length === 0 || !canRegisterUsers(user)) {
    return [];
  }

  const authorizedBranchIds = new Set(user.authorizedBranchIds ?? []);
  return branches.filter((branch) => authorizedBranchIds.has(branch.id));
}

export function canRegisterInBranch(
  user: AuthUser | null,
  targetBranchId: string,
  branches: readonly BranchRef[],
): boolean {
  if (!targetBranchId) return false;
  return getRegisterableBranches(user, branches).some(
    (branch) => branch.id === targetBranchId,
  );
}

function roleCoversBranch(
  user: AuthUser,
  roleId: RoleId,
  branch: BranchRef,
): boolean {
  if (roleId !== "SUPER_GROUP_ADMIN") return false;
  const scope = ROLES[roleId]?.registrationScope;
  if (scope !== "GLOBAL_AUTHORIZED_BRANCHES") return false;
  return (user.authorizedBranchIds ?? []).includes(branch.id);
}

/**
 * Computes the union of roles a user is permitted to assign across their
 * registration-capable roles. Fails closed when `user` is null or unauthorized.
 */
export function getAssignableRoles(user: AuthUser | null): RoleId[] {
  if (!user || !canRegisterUsers(user)) {
    return [];
  }

  const allowed = new Set<RoleId>();
  for (const roleId of user.roles) {
    const assignable = ASSIGNABLE_ROLES_BY_REGISTRANT[roleId];
    if (!assignable) continue;
    for (const targetRole of assignable) {
      allowed.add(targetRole);
    }
  }

  return ROLE_IDS.filter((id) => allowed.has(id));
}

/**
 * Computes the union of roles a user may assign specifically inside `targetBranchId`,
 * considering only the user's roles whose branch/region scope covers that branch.
 */
export function getAssignableRolesForBranch(
  user: AuthUser | null,
  targetBranchId: string,
  branches: readonly BranchRef[],
): RoleId[] {
  if (!user || !targetBranchId || !canRegisterUsers(user)) {
    return [];
  }

  const branch = branches.find((item) => item.id === targetBranchId);
  if (!branch) {
    return [];
  }

  const allowed = new Set<RoleId>();
  for (const roleId of user.roles) {
    if (!roleCoversBranch(user, roleId, branch)) continue;
    const assignable = ASSIGNABLE_ROLES_BY_REGISTRANT[roleId];
    if (!assignable) continue;
    for (const targetRole of assignable) {
      allowed.add(targetRole);
    }
  }

  return ROLE_IDS.filter((id) => allowed.has(id));
}

/**
 * Validates that every selected role may be assigned by `user` inside `targetBranchId`.
 */
export function canAssignRolesInBranch(
  user: AuthUser | null,
  rolesToAssign: readonly RoleId[],
  targetBranchId: string,
  branches: readonly BranchRef[],
): boolean {
  if (!user || rolesToAssign.length === 0) return false;
  if (!canRegisterInBranch(user, targetBranchId, branches)) return false;

  const allowed = new Set(
    getAssignableRolesForBranch(user, targetBranchId, branches),
  );
  return rolesToAssign.every((roleId) => allowed.has(roleId));
}

function normalizeRoutePath(href: string): string {
  const withoutQuery = href.split(/[?#]/)[0] ?? "";
  if (!withoutQuery || withoutQuery === "/") return "/";
  return withoutQuery.endsWith("/")
    ? withoutQuery.slice(0, -1)
    : withoutQuery;
}

const STUDENTS_DIRECTORY_PERMISSIONS = [
  PERMISSIONS.STUDENTS_FULL_ACCESS,
  PERMISSIONS.STUDENTS_MANAGE,
  PERMISSIONS.STUDENTS_VIEW,
  PERMISSIONS.STUDENTS_APPROVE_TRANSFER,
  PERMISSIONS.STUDENTS_CLEARANCE,
  PERMISSIONS.STUDENTS_ASSIGNED_CLASSES,
] as const;

const STUDENTS_REGISTERS_PERMISSIONS = [
  PERMISSIONS.STUDENTS_FULL_ACCESS,
  PERMISSIONS.STUDENTS_MANAGE,
  PERMISSIONS.STUDENTS_VIEW,
  PERMISSIONS.STUDENTS_APPROVE_TRANSFER,
] as const;

const PARENTS_ACCESS_PERMISSIONS = [
  PERMISSIONS.STUDENTS_LINKED_CHILD,
  PERMISSIONS.STUDENTS_MANAGE,
  PERMISSIONS.STUDENTS_APPROVE_TRANSFER,
  PERMISSIONS.STUDENTS_VIEW,
] as const;

/**
 * Single source of truth for route-level access control across sidebar navigation,
 * global search filtering, and Server Component page guards.
 *
 * Strict fail-closed policy:
 * - Unauthenticated users or users with no roles are denied.
 * - `SUPER_GROUP_ADMIN` can access all routes.
 * - Undocumented modules are restricted strictly to `SUPER_GROUP_ADMIN` until
 *   explicit permissions are confirmed (except existing role placeholder homes
 *   `/hr`, `/library`, and `/transport`).
 */
export function canAccessRoute(user: AuthUser | null, href: string): boolean {
  if (!user || user.roles.length === 0) return false;
  if (hasRole(user, "SUPER_GROUP_ADMIN")) return true;

  const path = normalizeRoutePath(href);

  if (path === "/workspace") {
    return true;
  }

  if (path === "/dashboard" || path.startsWith("/dashboard/")) {
    return false;
  }

  if (
    path === "/settings/users" ||
    path.startsWith("/settings/users/")
  ) {
    return canRegisterUsers(user);
  }

  if (
    path === "/students/registers" ||
    path.startsWith("/students/registers/")
  ) {
    return hasAnyPermission(user, STUDENTS_REGISTERS_PERMISSIONS);
  }

  if (path === "/students" || path.startsWith("/students/")) {
    return hasAnyPermission(user, STUDENTS_DIRECTORY_PERMISSIONS);
  }

  if (path === "/parents" || path.startsWith("/parents/")) {
    return hasAnyPermission(user, PARENTS_ACCESS_PERMISSIONS);
  }

  if (path === "/hr" || path.startsWith("/hr/")) {
    return hasRole(user, "HR_MANAGER");
  }

  if (path === "/library" || path.startsWith("/library/")) {
    return hasRole(user, "LIBRARIAN");
  }

  if (path === "/transport" || path.startsWith("/transport/")) {
    return hasRole(user, "TRANSPORT_MANAGER");
  }

  return false;
}
