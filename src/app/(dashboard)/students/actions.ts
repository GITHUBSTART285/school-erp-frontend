"use server";

import { revalidatePath, updateTag } from "next/cache";
import { PERMISSIONS } from "@/constants/rbac";
import { getCurrentUser } from "@/lib/auth-session";
import { hasAnyPermission, hasPermission, hasRole } from "@/lib/rbac";
import {
  DEMO_BRANCHES,
  promoteStudentsSchema,
  studentDocumentMetaSchema,
  studentSchema,
  transferBranchSchema,
  withdrawStudentSchema,
} from "@/schemas/students/student.schema";
import { isDevAuthEnabled } from "@/services/dev/dev-auth.store";
import {
  canRegionalHeadTransferBetween,
  resolveStudentScope,
} from "@/services/students/students.queries";
import {
  addStudentDocument,
  createStudent,
  deleteStudent,
  getActiveStudentsByClassSection,
  getStudentById,
  promoteStudents,
  removeStudentDocument,
  restoreStudent,
  searchGuardians,
  transferStudentBranch,
  updateStudent,
  withdrawStudent,
  type GuardianOption,
  type StudentScope,
  type StudentServiceErrorCode,
} from "@/services/students/students.service";
import type { ActionResult } from "@/types/action-result";
import type { AuthUser, PermissionId } from "@/types/rbac/rbac.types";
import type { Student, StudentBranch } from "@/types/students/student.types";

export type StudentActionResult = ActionResult & {
  code?: StudentServiceErrorCode;
};

const STUDENTS_MANAGE_PERMISSIONS = [
  PERMISSIONS.STUDENTS_FULL_ACCESS,
  PERMISSIONS.STUDENTS_MANAGE,
] as const;

const STUDENTS_TRANSFER_PERMISSIONS = [
  PERMISSIONS.STUDENTS_FULL_ACCESS,
  PERMISSIONS.STUDENTS_APPROVE_TRANSFER,
] as const;

const STUDENTS_STAFF_READ_PERMISSIONS = [
  PERMISSIONS.STUDENTS_FULL_ACCESS,
  PERMISSIONS.STUDENTS_MANAGE,
  PERMISSIONS.STUDENTS_VIEW,
  PERMISSIONS.STUDENTS_APPROVE_TRANSFER,
  PERMISSIONS.STUDENTS_CLEARANCE,
  PERMISSIONS.STUDENTS_ASSIGNED_CLASSES,
] as const;

const UNAVAILABLE_MESSAGE =
  "Student service is not connected yet. Demo storage is disabled in production.";

function resolveStudentBranch(student: Pick<Student, "branch">): StudentBranch {
  return student.branch && DEMO_BRANCHES.includes(student.branch)
    ? student.branch
    : DEMO_BRANCHES[0];
}

function canManageStudentBranch(user: AuthUser, branch: StudentBranch): boolean {
  if (hasRole(user, "SUPER_GROUP_ADMIN")) {
    return (user.authorizedBranchIds ?? []).includes(branch);
  }
  if (hasPermission(user, PERMISSIONS.STUDENTS_MANAGE)) {
    return Boolean(
      user.branchId &&
        DEMO_BRANCHES.includes(user.branchId as StudentBranch) &&
        user.branchId === branch,
    );
  }
  return false;
}

function canApproveStudentTransfer(
  user: AuthUser,
  sourceBranch: StudentBranch,
  targetBranch: StudentBranch,
): boolean {
  if (hasRole(user, "SUPER_GROUP_ADMIN")) {
    const allowed = new Set(user.authorizedBranchIds ?? []);
    return allowed.has(sourceBranch) && allowed.has(targetBranch);
  }
  if (hasRole(user, "CITY_REGIONAL_HEAD")) {
    return (
      hasPermission(user, PERMISSIONS.STUDENTS_APPROVE_TRANSFER) &&
      canRegionalHeadTransferBetween(user, sourceBranch, targetBranch)
    );
  }
  return false;
}

async function authorizeStudentAction(
  permissions: readonly PermissionId[],
): Promise<
  | { ok: true; user: AuthUser; scope: StudentScope }
  | { ok: false; code: StudentServiceErrorCode; message: string }
> {
  if (!isDevAuthEnabled()) {
    return { ok: false, code: "UNAVAILABLE", message: UNAVAILABLE_MESSAGE };
  }

  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    };
  }
  if (!hasAnyPermission(user, permissions)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You do not have permission to perform this action.",
    };
  }
  const scopeRes = resolveStudentScope(user);
  if (!scopeRes.ok) return scopeRes;
  return { ok: true, user, scope: scopeRes.data };
}

export async function saveStudentAction(
  id: string | null,
  raw: unknown,
): Promise<StudentActionResult> {
  const auth = await authorizeStudentAction(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  const parsed = studentSchema.safeParse(raw);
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

  try {
    if (id) {
      const existingRes = await getStudentById(id, auth.scope);
      if (!existingRes.ok) {
        return { ok: false, code: existingRes.code, message: existingRes.message };
      }
      const existing = existingRes.data;
      if (existing.withdrawnAt) {
        return {
          ok: false,
          code: "VALIDATION",
          message: "Withdrawn students cannot be edited.",
        };
      }
      const currentBranch = resolveStudentBranch(existing);
      if (!canManageStudentBranch(auth.user, currentBranch)) {
        return {
          ok: false,
          code: "FORBIDDEN",
          message: "You are not authorized to manage students in this branch.",
        };
      }
      if (parsed.data.branch !== currentBranch) {
        return {
          ok: false,
          code: "VALIDATION",
          message: "Branch can only be changed through Transfer.",
          fieldErrors: { branch: "Branch can only be changed through Transfer." },
        };
      }
      const updated = await updateStudent(id, parsed.data, auth.scope);
      if (!updated.ok) {
        return { ok: false, code: updated.code, message: updated.message };
      }
    } else {
      if (!canManageStudentBranch(auth.user, parsed.data.branch)) {
        return {
          ok: false,
          code: "FORBIDDEN",
          message: "You are not authorized to add students in this branch.",
          fieldErrors: { branch: "Select a branch within your authorized scope." },
        };
      }
      const created = await createStudent(parsed.data, auth.scope);
      if (!created.ok) {
        return { ok: false, code: created.code, message: created.message };
      }
    }
  } catch {
    return { ok: false, message: "Could not save student. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

export async function addStudentDocumentAction(
  studentId: string,
  raw: unknown,
): Promise<StudentActionResult> {
  const auth = await authorizeStudentAction(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  const parsed = studentDocumentMetaSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted document fields.",
      fieldErrors,
    };
  }

  try {
    const existingRes = await getStudentById(studentId, auth.scope);
    if (!existingRes.ok) {
      return { ok: false, code: existingRes.code, message: existingRes.message };
    }
    const existing = existingRes.data;
    if (!canManageStudentBranch(auth.user, resolveStudentBranch(existing))) {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "You are not authorized to manage documents in this branch.",
      };
    }
    if (existing.withdrawnAt) {
      return {
        ok: false,
        code: "VALIDATION",
        message: "Documents cannot be added for a withdrawn student.",
      };
    }
    const added = await addStudentDocument(studentId, parsed.data, auth.scope);
    if (!added.ok) {
      return { ok: false, code: added.code, message: added.message };
    }
  } catch {
    return { ok: false, message: "Could not save document metadata. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

export async function removeStudentDocumentAction(
  studentId: string,
  documentId: string,
): Promise<StudentActionResult> {
  const auth = await authorizeStudentAction(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  try {
    const existingRes = await getStudentById(studentId, auth.scope);
    if (!existingRes.ok) {
      return { ok: false, code: existingRes.code, message: existingRes.message };
    }
    const existing = existingRes.data;
    if (!canManageStudentBranch(auth.user, resolveStudentBranch(existing))) {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "You are not authorized to manage documents in this branch.",
      };
    }
    if (existing.withdrawnAt) {
      return {
        ok: false,
        code: "VALIDATION",
        message: "Documents cannot be removed for a withdrawn student.",
      };
    }
    const removed = await removeStudentDocument(
      studentId,
      documentId,
      auth.scope,
    );
    if (!removed.ok) {
      return { ok: false, code: removed.code, message: removed.message };
    }
  } catch {
    return { ok: false, message: "Could not remove document. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

export async function deleteStudentAction(
  id: string,
): Promise<StudentActionResult> {
  const auth = await authorizeStudentAction(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  let deactivatedAccountId: string | null = null;
  try {
    const existingRes = await getStudentById(id, auth.scope);
    if (!existingRes.ok) {
      return { ok: false, code: existingRes.code, message: existingRes.message };
    }
    const existing = existingRes.data;
    if (!canManageStudentBranch(auth.user, resolveStudentBranch(existing))) {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "You are not authorized to archive students in this branch.",
      };
    }
    if (!existing.withdrawnAt) {
      return {
        ok: false,
        code: "VALIDATION",
        message: "Only withdrawn students can be archived. Withdraw the student first.",
      };
    }
    const removed = await deleteStudent(id, auth.scope);
    if (!removed.ok) {
      return { ok: false, code: removed.code, message: removed.message };
    }
    deactivatedAccountId = removed.deactivatedAccountId ?? null;
  } catch {
    return { ok: false, message: "Could not archive student. Please try again." };
  }

  updateTag("students");
  revalidatePath("/students");
  revalidatePath("/students/archived");
  if (deactivatedAccountId) {
    revalidatePath("/settings/users");
  }
  return { ok: true };
}

export async function restoreStudentAction(
  id: string,
): Promise<StudentActionResult> {
  const auth = await authorizeStudentAction(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  try {
    const restored = await restoreStudent(id, auth.scope);
    if (!restored.ok) {
      return { ok: false, code: restored.code, message: restored.message };
    }
  } catch {
    return { ok: false, message: "Could not restore student. Please try again." };
  }

  updateTag("students");
  revalidatePath("/students");
  revalidatePath("/students/archived");
  return { ok: true };
}

export async function getPromotionCandidatesAction(
  className: string,
  section: string,
  branch?: StudentBranch,
): Promise<Student[]> {
  const auth = await authorizeStudentAction(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return [];
  const targetBranch =
    branch && DEMO_BRANCHES.includes(branch) ? branch : auth.scope.allowedBranches[0];
  if (!targetBranch || !canManageStudentBranch(auth.user, targetBranch)) {
    return [];
  }
  const result = await getActiveStudentsByClassSection(
    className,
    section,
    targetBranch,
    auth.scope,
  );
  return result.ok ? result.data : [];
}

export async function promoteStudentsAction(
  raw: unknown,
): Promise<StudentActionResult> {
  const auth = await authorizeStudentAction(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  const parsed = promoteStudentsSchema.safeParse(raw);
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message ?? "Please review the promotion details.";
    return { ok: false, code: "VALIDATION", message: firstMessage };
  }

  if (!canManageStudentBranch(auth.user, parsed.data.branch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to promote students in this branch.",
    };
  }

  try {
    const result = await promoteStudents(parsed.data, auth.scope);
    if (!result.ok) {
      return { ok: false, code: result.code, message: result.message };
    }
  } catch {
    return { ok: false, message: "Could not promote students. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

export async function withdrawStudentAction(
  id: string,
  raw: unknown,
): Promise<StudentActionResult> {
  const auth = await authorizeStudentAction(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  const parsed = withdrawStudentSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted withdrawal fields.",
      fieldErrors,
    };
  }

  try {
    const existingRes = await getStudentById(id, auth.scope);
    if (!existingRes.ok) {
      return { ok: false, code: existingRes.code, message: existingRes.message };
    }
    if (!canManageStudentBranch(auth.user, resolveStudentBranch(existingRes.data))) {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "You are not authorized to withdraw students in this branch.",
      };
    }
    const result = await withdrawStudent(id, parsed.data, auth.scope);
    if (!result.ok) {
      return { ok: false, code: result.code, message: result.message };
    }
  } catch {
    return { ok: false, message: "Could not withdraw student. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

export async function searchGuardiansAction(
  query: string,
): Promise<GuardianOption[]> {
  const auth = await authorizeStudentAction(STUDENTS_STAFF_READ_PERMISSIONS);
  if (!auth.ok) return [];
  const result = await searchGuardians(query, auth.scope);
  return result.ok ? result.data : [];
}

export async function transferStudentBranchAction(
  id: string,
  raw: unknown,
): Promise<StudentActionResult> {
  const auth = await authorizeStudentAction(STUDENTS_TRANSFER_PERMISSIONS);
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  const parsed = transferBranchSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted transfer fields.",
      fieldErrors,
    };
  }

  let syncedAccountId: string | null = null;
  try {
    const existingRes = await getStudentById(id, auth.scope);
    if (!existingRes.ok) {
      return { ok: false, code: existingRes.code, message: existingRes.message };
    }
    const sourceBranch = resolveStudentBranch(existingRes.data);
    if (
      !canApproveStudentTransfer(auth.user, sourceBranch, parsed.data.targetBranch)
    ) {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "You are not authorized to approve transfers for these branches.",
      };
    }
    const result = await transferStudentBranch(
      id,
      parsed.data,
      auth.scope,
      auth.user.id,
    );
    if (!result.ok) {
      return { ok: false, code: result.code, message: result.message };
    }
    syncedAccountId = result.syncedAccountId ?? null;
  } catch {
    return { ok: false, message: "Could not transfer student. Please try again." };
  }

  updateTag("students");
  if (syncedAccountId) {
    revalidatePath("/settings/users");
  }
  return { ok: true };
}

