import { canRegisterInBranch, canRegisterUsers } from "@/lib/rbac";
import { DEMO_BRANCHES } from "@/schemas/students/student.schema";
import type { UpdateUserInput } from "@/schemas/users/manage-user.schema";
import {
  DEV_ORGANIZATION_ID,
  getDevBranches,
  getDevUserById,
  hasActiveStudentAccountLink,
  isDevAuthEnabled,
  listDevUsers,
  resetDevUserPassword,
  setDevUserActive,
  updateDevUser,
  type DevUserPublic,
} from "@/services/dev/dev-auth.store";
import { listDevRegions } from "@/services/dev/dev-organization.store";
import {
  getStudentById,
  queryStudents,
  type StudentScope,
} from "@/services/students/students.service";
import type { AuthUser, BranchRef, RoleId } from "@/types/rbac/rbac.types";
import type { Student, StudentBranch } from "@/types/students/student.types";
import type {
  AssignableRegionOption,
  LinkableStudentOption,
  ManagedUser,
  PaginatedUsersResult,
  UserListQuery,
  UserManagementResult,
} from "@/types/users/user-management.types";

export type { AssignableRegionOption, LinkableStudentOption, ManagedUser };

export type ValidateStudentLinksInput = {
  roles: readonly RoleId[];
  branchId: string;
  studentId?: string | null;
  linkedStudentIds?: readonly string[];
  excludeUserId?: string;
};

export type ValidatedStudentLinks = {
  studentId: string | null;
  linkedStudentIds: string[];
};

function resolveStudentBranch(branch?: StudentBranch): StudentBranch {
  return branch && DEMO_BRANCHES.includes(branch) ? branch : DEMO_BRANCHES[0];
}

function studentBelongsToOrg(student: Student, organizationId: string): boolean {
  const studentOrgId =
    typeof student.organizationId === "string"
      ? student.organizationId.trim()
      : "";
  if (studentOrgId) return studentOrgId === organizationId;
  // Legacy untagged dev student records belong solely to the dev org.
  return organizationId === DEV_ORGANIZATION_ID;
}

/**
 * API-ready User Management service boundary.
 *
 * Security rules:
 * - Only `SUPER_GROUP_ADMIN` with a non-empty `actor.organizationId` may read
 *   or mutate users.
 * - Cross-organization user IDs strictly return `NOT_FOUND`.
 * - Outside `NODE_ENV === "development"`, every operation fails closed with
 *   structured `UNAVAILABLE` (never masquerading as an empty user list).
 * - Passwords and hashes are never returned.
 */

function toManagedUser(record: DevUserPublic): ManagedUser {
  return {
    id: record.id,
    organizationId: record.organizationId ?? null,
    fullName: record.fullName,
    email: record.email,
    mobileNumber: record.mobileNumber,
    loginId: record.loginId,
    roles: [...record.roles],
    authorizedBranchIds: [...record.authorizedBranchIds],
    assignedRegionIds: record.assignedRegionIds
      ? [...record.assignedRegionIds]
      : [],
    branchId: record.branchId,
    studentId: record.studentId ?? null,
    linkedStudentIds: record.linkedStudentIds
      ? [...record.linkedStudentIds]
      : [],
    isActive: record.isActive,
    createdAt: record.createdAt,
  };
}

function authorizeUserAdmin(
  actor: AuthUser | null,
):
  | { ok: true; organizationId: string }
  | {
      ok: false;
      code: "UNAUTHENTICATED" | "FORBIDDEN" | "UNAVAILABLE";
      message: string;
    } {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "User management service is not connected yet.",
    };
  }

  if (!actor) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    };
  }

  if (!canRegisterUsers(actor)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Only Super / Group Admin accounts can manage users.",
    };
  }

  const organizationId =
    typeof actor.organizationId === "string"
      ? actor.organizationId.trim()
      : "";
  if (!organizationId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }

  return { ok: true, organizationId };
}

function deriveAuthorizedStudentScope(
  actor: AuthUser,
  organizationId: string,
  branches: readonly BranchRef[],
): StudentScope {
  const allowedBranches = DEMO_BRANCHES.filter((branch) =>
    canRegisterInBranch(actor, branch, branches),
  );
  return { organizationId, allowedBranches };
}

export async function listAssignableRegions(
  actor: AuthUser | null,
): Promise<UserManagementResult<AssignableRegionOption[]>> {
  const auth = authorizeUserAdmin(actor);
  if (!auth.ok) return auth;

  const regions = listDevRegions(auth.organizationId).map((region) => ({
    id: region.id,
    name: region.name,
    code: region.code,
  }));
  return { ok: true, data: regions };
}

export async function validateAssignedRegions(
  actor: AuthUser | null,
  input: {
    roles: readonly RoleId[];
    assignedRegionIds?: readonly string[];
  },
): Promise<UserManagementResult<string[]>> {
  const auth = authorizeUserAdmin(actor);
  if (!auth.ok) return auth;

  const role = input.roles.length === 1 ? input.roles[0] : null;
  const deduped = Array.from(
    new Set(
      (input.assignedRegionIds ?? [])
        .map((id) => (typeof id === "string" ? id.trim() : ""))
        .filter(Boolean),
    ),
  );

  if (role !== "CITY_REGIONAL_HEAD") {
    if (deduped.length > 0) {
      return {
        ok: false,
        code: "VALIDATION",
        message:
          "Assigned regions are only allowed for City / Regional Head accounts.",
        fieldErrors: {
          assignedRegionIds:
            "Assigned regions are only allowed for City / Regional Head accounts.",
        },
      };
    }
    return { ok: true, data: [] };
  }

  if (deduped.length === 0) {
    return { ok: true, data: [] };
  }

  const orgRegions = new Set(
    listDevRegions(auth.organizationId).map((region) => region.id),
  );
  for (const regionId of deduped) {
    if (!orgRegions.has(regionId)) {
      return {
        ok: false,
        code: "NOT_FOUND",
        message: "One or more selected regions were not found in your organization.",
        fieldErrors: {
          assignedRegionIds: "Select only regions belonging to your organization.",
        },
      };
    }
  }

  return { ok: true, data: deduped };
}

export async function listLinkableStudents(
  actor: AuthUser | null,
  branches: readonly BranchRef[],
): Promise<UserManagementResult<LinkableStudentOption[]>> {
  const auth = authorizeUserAdmin(actor);
  if (!auth.ok) return auth;

  const scope = deriveAuthorizedStudentScope(
    actor!,
    auth.organizationId,
    branches,
  );
  if (scope.allowedBranches.length === 0) {
    return { ok: true, data: [] };
  }

  const pageRes = await queryStudents({ page: 1, pageSize: 100000 }, scope);
  if (!pageRes.ok) {
    return { ok: false, code: pageRes.code, message: pageRes.message };
  }

  const options: LinkableStudentOption[] = [];

  for (const student of pageRes.data.items) {
    if (student.deletedAt) continue;
    if (!studentBelongsToOrg(student, auth.organizationId)) continue;
    const branch = resolveStudentBranch(student.branch);
    if (!canRegisterInBranch(actor!, branch, branches)) continue;
    options.push({
      id: student.id,
      name: student.name,
      admissionNo: student.admissionNo,
      className: student.className,
      section: student.section,
      branch,
    });
  }

  return { ok: true, data: options };
}

/**
 * Shared server-side student link validation used by both registration and
 * user update actions. Reads fresh uncached records from `students.service`.
 */
export async function validateStudentLinks(
  actor: AuthUser | null,
  input: ValidateStudentLinksInput,
  branches: readonly BranchRef[],
): Promise<UserManagementResult<ValidatedStudentLinks>> {
  const auth = authorizeUserAdmin(actor);
  if (!auth.ok) return auth;

  const role = input.roles.length === 1 ? input.roles[0] : null;
  const rawStudentId =
    typeof input.studentId === "string" ? input.studentId.trim() : "";
  const rawLinkedIds = Array.from(
    new Set(
      (input.linkedStudentIds ?? [])
        .map((id) => (typeof id === "string" ? id.trim() : ""))
        .filter(Boolean),
    ),
  );

  if (role === "STUDENT") {
    if (rawLinkedIds.length > 0) {
      return {
        ok: false,
        code: "VALIDATION",
        message:
          "Multiple linked students are only allowed for Parent / Guardian accounts.",
        fieldErrors: {
          linkedStudentIds:
            "Multiple linked students are only allowed for Parent / Guardian accounts.",
        },
      };
    }
    if (!rawStudentId) {
      return { ok: true, data: { studentId: null, linkedStudentIds: [] } };
    }

    const scope = deriveAuthorizedStudentScope(
      actor!,
      auth.organizationId,
      branches,
    );
    const studentRes = await getStudentById(rawStudentId, scope);
    if (!studentRes.ok) {
      if (studentRes.code === "FORBIDDEN") {
        return {
          ok: false,
          code: "FORBIDDEN",
          message: "You are not authorized to link a student from this branch.",
          fieldErrors: { studentId: "Select a student from an authorized branch." },
        };
      }
      if (studentRes.code === "UNAVAILABLE") {
        return {
          ok: false,
          code: "UNAVAILABLE",
          message: studentRes.message,
        };
      }
      return {
        ok: false,
        code: "NOT_FOUND",
        message: "Selected student record was not found.",
        fieldErrors: { studentId: "Select an existing, non-archived student." },
      };
    }
    const student = studentRes.data;
    if (student.deletedAt) {
      return {
        ok: false,
        code: "NOT_FOUND",
        message: "Selected student record was not found.",
        fieldErrors: { studentId: "Select an existing, non-archived student." },
      };
    }
    if (!studentBelongsToOrg(student, auth.organizationId)) {
      return {
        ok: false,
        code: "NOT_FOUND",
        message: "Selected student record was not found.",
        fieldErrors: { studentId: "Select a student within your organization." },
      };
    }

    const studentBranch = resolveStudentBranch(student.branch);
    if (!canRegisterInBranch(actor!, studentBranch, branches)) {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "You are not authorized to link a student from this branch.",
        fieldErrors: { studentId: "Select a student from an authorized branch." },
      };
    }
    if (studentBranch !== input.branchId) {
      return {
        ok: false,
        code: "VALIDATION",
        message:
          "Linked student's branch must match the account's assigned branch.",
        fieldErrors: { studentId: `Select a student from ${input.branchId}.` },
      };
    }
    if (
      hasActiveStudentAccountLink(
        rawStudentId,
        auth.organizationId,
        input.excludeUserId,
      )
    ) {
      return {
        ok: false,
        code: "CONFLICT",
        message:
          "Another active student account is already linked to this student.",
        fieldErrors: {
          studentId: "This student already has an active login account.",
        },
      };
    }

    return {
      ok: true,
      data: { studentId: rawStudentId, linkedStudentIds: [] },
    };
  }

  if (role === "PARENT_GUARDIAN") {
    if (rawStudentId) {
      return {
        ok: false,
        code: "VALIDATION",
        message: "Single student ID is only allowed for Student accounts.",
        fieldErrors: {
          studentId: "Single student ID is only allowed for Student accounts.",
        },
      };
    }

    const scope = deriveAuthorizedStudentScope(
      actor!,
      auth.organizationId,
      branches,
    );
    for (const id of rawLinkedIds) {
      const studentRes = await getStudentById(id, scope);
      if (!studentRes.ok) {
        if (studentRes.code === "FORBIDDEN") {
          return {
            ok: false,
            code: "FORBIDDEN",
            message:
              "You are not authorized to link a student from that branch.",
            fieldErrors: {
              linkedStudentIds: "Select only students from authorized branches.",
            },
          };
        }
        if (studentRes.code === "UNAVAILABLE") {
          return {
            ok: false,
            code: "UNAVAILABLE",
            message: studentRes.message,
          };
        }
        return {
          ok: false,
          code: "NOT_FOUND",
          message: "One or more selected student records were not found.",
          fieldErrors: {
            linkedStudentIds: "Select only existing, non-archived students.",
          },
        };
      }
      const student = studentRes.data;
      if (student.deletedAt) {
        return {
          ok: false,
          code: "NOT_FOUND",
          message: "One or more selected student records were not found.",
          fieldErrors: {
            linkedStudentIds: "Select only existing, non-archived students.",
          },
        };
      }
      if (!studentBelongsToOrg(student, auth.organizationId)) {
        return {
          ok: false,
          code: "NOT_FOUND",
          message: "One or more selected student records were not found.",
          fieldErrors: {
            linkedStudentIds: "Select only students within your organization.",
          },
        };
      }
      const studentBranch = resolveStudentBranch(student.branch);
      if (!canRegisterInBranch(actor!, studentBranch, branches)) {
        return {
          ok: false,
          code: "FORBIDDEN",
          message:
            "You are not authorized to link a student from that branch.",
          fieldErrors: {
            linkedStudentIds: "Select only students from authorized branches.",
          },
        };
      }
    }

    return {
      ok: true,
      data: { studentId: null, linkedStudentIds: rawLinkedIds },
    };
  }

  if (rawStudentId || rawLinkedIds.length > 0) {
    return {
      ok: false,
      code: "VALIDATION",
      message:
        "Student links are only allowed for Student and Parent / Guardian accounts.",
      fieldErrors: {
        ...(rawStudentId
          ? { studentId: "Student linkage is only allowed for Student accounts." }
          : {}),
        ...(rawLinkedIds.length > 0
          ? {
              linkedStudentIds:
                "Linked students are only allowed for Parent / Guardian accounts.",
            }
          : {}),
      },
    };
  }

  return { ok: true, data: { studentId: null, linkedStudentIds: [] } };
}

export async function listManagedUsers(
  actor: AuthUser | null,
  query: UserListQuery = {},
): Promise<UserManagementResult<PaginatedUsersResult>> {
  const auth = authorizeUserAdmin(actor);
  if (!auth.ok) return auth;

  const all = listDevUsers(auth.organizationId).map(toManagedUser);
  const q = query.q?.trim().toLowerCase() ?? "";

  const filtered = all.filter((user) => {
    if (query.role && query.role !== "all" && !user.roles.includes(query.role)) {
      return false;
    }
    if (query.status === "active" && !user.isActive) return false;
    if (query.status === "disabled" && user.isActive) return false;
    if (query.branchId && query.branchId !== "all") {
      const matchesBranch =
        user.branchId === query.branchId ||
        user.authorizedBranchIds.includes(query.branchId);
      if (!matchesBranch) return false;
    }
    if (!q) return true;
    return (
      user.fullName.toLowerCase().includes(q) ||
      user.loginId.toLowerCase().includes(q) ||
      user.email.toLowerCase().includes(q)
    );
  });

  const pageSize = Math.max(1, Math.min(1000, query.pageSize ?? 50));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, query.page ?? 1), totalPages);
  const start = (page - 1) * pageSize;

  return {
    ok: true,
    data: {
      items: filtered.slice(start, start + pageSize),
      total,
      page,
      pageSize,
    },
  };
}

export async function getManagedUserById(
  actor: AuthUser | null,
  id: string,
): Promise<UserManagementResult<ManagedUser>> {
  const auth = authorizeUserAdmin(actor);
  if (!auth.ok) return auth;

  const found = getDevUserById(id, auth.organizationId);
  if (!found) {
    return { ok: false, code: "NOT_FOUND", message: "User not found." };
  }

  return { ok: true, data: toManagedUser(found) };
}

export async function updateManagedUser(
  actor: AuthUser | null,
  id: string,
  input: UpdateUserInput,
): Promise<UserManagementResult<ManagedUser>> {
  const auth = authorizeUserAdmin(actor);
  if (!auth.ok) return auth;

  const result = updateDevUser(id, input, auth.organizationId);
  if (!result.ok) {
    return {
      ok: false,
      code: result.code ?? "VALIDATION",
      message: result.message,
      fieldErrors: result.fieldErrors,
    };
  }
  return { ok: true, data: toManagedUser(result.user) };
}

export async function resetManagedUserPassword(
  actor: AuthUser | null,
  id: string,
  newPassword: string,
): Promise<UserManagementResult<{ id: string }>> {
  const auth = authorizeUserAdmin(actor);
  if (!auth.ok) return auth;

  const result = resetDevUserPassword(id, newPassword, auth.organizationId);
  if (!result.ok) {
    return {
      ok: false,
      code: result.code ?? "VALIDATION",
      message: result.message,
    };
  }
  return { ok: true, data: { id } };
}

export async function setManagedUserActive(
  actor: AuthUser | null,
  id: string,
  isActive: boolean,
  branches?: readonly BranchRef[],
): Promise<UserManagementResult<ManagedUser>> {
  const auth = authorizeUserAdmin(actor);
  if (!auth.ok) return auth;

  const existing = getDevUserById(id, auth.organizationId);
  if (!existing) {
    return { ok: false, code: "NOT_FOUND", message: "User not found." };
  }

  const linkedStudentId =
    typeof existing.studentId === "string" ? existing.studentId.trim() : "";
  if (
    isActive &&
    existing.roles.includes("STUDENT") &&
    linkedStudentId.length > 0
  ) {
    if (
      hasActiveStudentAccountLink(linkedStudentId, auth.organizationId, existing.id)
    ) {
      return {
        ok: false,
        code: "CONFLICT",
        message:
          "Another active student account is already linked to this student.",
      };
    }

    const assignedBranch =
      typeof existing.branchId === "string" ? existing.branchId.trim() : "";
    if (!assignedBranch) {
      return {
        ok: false,
        code: "VALIDATION",
        message:
          "Assigned branch is required to reactivate a linked student account.",
      };
    }

    const effectiveBranches = branches ?? getDevBranches();
    const linkCheck = await validateStudentLinks(
      actor,
      {
        roles: existing.roles,
        branchId: assignedBranch,
        studentId: linkedStudentId,
        excludeUserId: existing.id,
      },
      effectiveBranches,
    );
    if (!linkCheck.ok) {
      return {
        ok: false,
        code: linkCheck.code,
        message: linkCheck.message,
      };
    }
  }

  const result = setDevUserActive(id, isActive, auth.organizationId);
  if (!result.ok) {
    return {
      ok: false,
      code: result.code ?? "VALIDATION",
      message: result.message,
    };
  }
  return { ok: true, data: toManagedUser(result.user) };
}
