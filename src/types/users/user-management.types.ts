import type { RoleId } from "@/types/rbac/rbac.types";
import type { StudentBranch } from "@/types/students/student.types";

/**
 * Sanitized student summary exposed to User Management account-linking UI.
 * Excludes guardians, documents, withdrawal notes, and transfer history.
 */
export type LinkableStudentOption = {
  id: string;
  name: string;
  admissionNo: string;
  className: string;
  section: string;
  branch: StudentBranch;
};

/**
 * Standalone API-ready User Management domain contracts.
 * Decoupled from the development-only in-memory auth store.
 */

export type AssignableRegionOption = {
  id: string;
  name: string;
  code: string;
};

export type ManagedUser = {
  readonly id: string;
  readonly organizationId: string | null;
  fullName: string;
  email: string;
  mobileNumber: string;
  loginId: string;
  roles: RoleId[];
  authorizedBranchIds: string[];
  assignedRegionIds?: string[];
  branchId: string | null;
  studentId?: string | null;
  linkedStudentIds?: string[];
  isActive: boolean;
  readonly createdAt: string;
};

export type UserManagementErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION"
  | "UNAVAILABLE";

export type UserManagementResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: UserManagementErrorCode;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export type UserListQuery = {
  q?: string;
  role?: RoleId | "all";
  status?: "all" | "active" | "disabled";
  branchId?: string | "all";
  page?: number;
  pageSize?: number;
};

export type PaginatedUsersResult = {
  items: ManagedUser[];
  total: number;
  page: number;
  pageSize: number;
};
