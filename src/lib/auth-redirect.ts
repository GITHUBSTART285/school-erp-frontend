import { PERMISSIONS } from "@/constants/rbac";
import { hasPermission, hasRole } from "@/lib/rbac";
import type { AuthUser } from "@/types/rbac/rbac.types";

/**
 * Centralized post-login and root-entry destination resolver for all 12 documented roles.
 *
 * Each user is assigned exactly one role; never inferred from email/Login ID.
 * - Unauthenticated / empty or invalid roles: `/login`
 * - `SUPER_GROUP_ADMIN`: `/dashboard` (global Super Admin dashboard)
 * - Staff with confirmed Students access: `/students`
 * - Roles with dedicated placeholder homes: `/hr`, `/library`, `/transport`
 * - `PARENT_GUARDIAN` (`students:linked_child`): `/parents`
 * - `STUDENT` (`students:own_record`): own `/students/[studentId]` when linked, else `/workspace`
 * - Any other authenticated role without a dedicated dashboard yet: `/workspace`
 *
 * Non-Super-Admin users are never routed to the Super Admin dashboard.
 */
export function getPostLoginRoute(user: AuthUser | null): string {
  if (!user || !Array.isArray(user.roles) || user.roles.length === 0) {
    return "/login";
  }

  if (hasRole(user, "SUPER_GROUP_ADMIN")) {
    return "/dashboard";
  }

  if (
    hasPermission(user, PERMISSIONS.STUDENTS_APPROVE_TRANSFER) ||
    hasPermission(user, PERMISSIONS.STUDENTS_MANAGE) ||
    hasPermission(user, PERMISSIONS.STUDENTS_VIEW) ||
    hasPermission(user, PERMISSIONS.STUDENTS_ASSIGNED_CLASSES)
  ) {
    return "/students";
  }

  if (hasRole(user, "HR_MANAGER")) {
    return "/hr";
  }

  if (hasRole(user, "LIBRARIAN")) {
    return "/library";
  }

  if (hasRole(user, "TRANSPORT_MANAGER")) {
    return "/transport";
  }

  if (hasPermission(user, PERMISSIONS.STUDENTS_LINKED_CHILD)) {
    return "/parents";
  }

  if (hasPermission(user, PERMISSIONS.STUDENTS_OWN_RECORD)) {
    const studentId = user.studentId?.trim();
    return studentId ? `/students/${encodeURIComponent(studentId)}` : "/workspace";
  }

  return "/workspace";
}
