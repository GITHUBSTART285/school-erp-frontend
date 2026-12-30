"use server";

import { updateTag } from "next/cache";
import { PERMISSIONS } from "@/constants/rbac";
import { hasPermission, hasRole } from "@/lib/rbac";
import { requireAnyPermission } from "@/lib/route-guard";
import type { AuthUser } from "@/types/rbac/rbac.types";
import {
  DEMO_BRANCHES,
  promoteStudentsSchema,
  studentDocumentMetaSchema,
  studentSchema,
  transferBranchSchema,
  withdrawStudentSchema,
} from "@/schemas/students/student.schema";
import {
  addStudentDocument,
  createStudent,
  deleteStudent,
  getActiveStudentsByClassSection,
  getStudentById,
  promoteStudents,
  removeStudentDocument,
  searchGuardians,
  transferStudentBranch,
  updateStudent,
  withdrawStudent,
  type GuardianOption,
} from "@/services/students/students.service";
import type { Student, StudentBranch } from "@/types/students/student.types";

export type ActionResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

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
    return Boolean(user.branchId && user.branchId === branch);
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
  return hasPermission(user, PERMISSIONS.STUDENTS_APPROVE_TRANSFER);
}

export async function saveStudentAction(id: string | null, raw: unknown): Promise<ActionResult> {
  const auth = await requireAnyPermission(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = studentSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors };
  }

  try {
    if (id) {
      const existing = await getStudentById(id);
      if (!existing) return { ok: false, message: "Student not found." };
      if (existing.withdrawnAt) {
        return { ok: false, message: "Withdrawn students cannot be edited." };
      }
      const currentBranch = resolveStudentBranch(existing);
      if (!canManageStudentBranch(auth.user, currentBranch)) {
        return { ok: false, message: "You are not authorized to manage students in this branch." };
      }
      if (parsed.data.branch !== currentBranch) {
        return {
          ok: false,
          message: "Branch can only be changed through Transfer.",
          fieldErrors: { branch: "Branch can only be changed through Transfer." },
        };
      }
      const updated = await updateStudent(id, parsed.data);
      if (!updated) return { ok: false, message: "Student not found." };
    } else {
      if (!canManageStudentBranch(auth.user, parsed.data.branch)) {
        return {
          ok: false,
          message: "You are not authorized to add students in this branch.",
          fieldErrors: { branch: "Select a branch within your authorized scope." },
        };
      }
      await createStudent(parsed.data);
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
): Promise<ActionResult> {
  const auth = await requireAnyPermission(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = studentDocumentMetaSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message: "Please fix the highlighted document fields.",
      fieldErrors,
    };
  }

  try {
    const existing = await getStudentById(studentId);
    if (!existing) return { ok: false, message: "Student not found." };
    if (!canManageStudentBranch(auth.user, resolveStudentBranch(existing))) {
      return { ok: false, message: "You are not authorized to manage documents in this branch." };
    }
    if (existing.withdrawnAt) {
      return { ok: false, message: "Documents cannot be added for a withdrawn student." };
    }
    const added = await addStudentDocument(studentId, parsed.data);
    if (!added) return { ok: false, message: "Student not found." };
  } catch {
    return { ok: false, message: "Could not save document metadata. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

export async function removeStudentDocumentAction(
  studentId: string,
  documentId: string,
): Promise<ActionResult> {
  const auth = await requireAnyPermission(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, message: auth.message };

  try {
    const existing = await getStudentById(studentId);
    if (!existing) return { ok: false, message: "Student not found." };
    if (!canManageStudentBranch(auth.user, resolveStudentBranch(existing))) {
      return { ok: false, message: "You are not authorized to manage documents in this branch." };
    }
    if (existing.withdrawnAt) {
      return { ok: false, message: "Documents cannot be removed for a withdrawn student." };
    }
    const removed = await removeStudentDocument(studentId, documentId);
    if (!removed) return { ok: false, message: "Document not found." };
  } catch {
    return { ok: false, message: "Could not remove document. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

export async function deleteStudentAction(id: string): Promise<ActionResult> {
  const auth = await requireAnyPermission(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, message: auth.message };

  try {
    const existing = await getStudentById(id);
    if (!existing) return { ok: false, message: "Student not found." };
    if (!canManageStudentBranch(auth.user, resolveStudentBranch(existing))) {
      return { ok: false, message: "You are not authorized to delete students in this branch." };
    }
    const removed = await deleteStudent(id);
    if (!removed) return { ok: false, message: "Student not found." };
  } catch {
    return { ok: false, message: "Could not delete student. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

export async function getPromotionCandidatesAction(
  className: string,
  section: string,
  branch?: StudentBranch,
): Promise<Student[]> {
  const auth = await requireAnyPermission(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return [];
  const targetBranch = branch && DEMO_BRANCHES.includes(branch) ? branch : DEMO_BRANCHES[0];
  if (!canManageStudentBranch(auth.user, targetBranch)) return [];
  return getActiveStudentsByClassSection(className, section, targetBranch);
}

export async function promoteStudentsAction(raw: unknown): Promise<ActionResult> {
  const auth = await requireAnyPermission(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = promoteStudentsSchema.safeParse(raw);
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message ?? "Please review the promotion details.";
    return { ok: false, message: firstMessage };
  }

  if (!canManageStudentBranch(auth.user, parsed.data.branch)) {
    return { ok: false, message: "You are not authorized to promote students in this branch." };
  }

  try {
    const result = await promoteStudents(parsed.data);
    if (!result.ok) return { ok: false, message: result.message };
  } catch {
    return { ok: false, message: "Could not promote students. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

export async function withdrawStudentAction(
  id: string,
  raw: unknown,
): Promise<ActionResult> {
  const auth = await requireAnyPermission(STUDENTS_MANAGE_PERMISSIONS);
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = withdrawStudentSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message: "Please fix the highlighted withdrawal fields.",
      fieldErrors,
    };
  }

  try {
    const existing = await getStudentById(id);
    if (!existing) return { ok: false, message: "Student not found." };
    if (!canManageStudentBranch(auth.user, resolveStudentBranch(existing))) {
      return { ok: false, message: "You are not authorized to withdraw students in this branch." };
    }
    const result = await withdrawStudent(id, parsed.data);
    if (!result.ok) return { ok: false, message: result.message };
  } catch {
    return { ok: false, message: "Could not withdraw student. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

export async function searchGuardiansAction(
  query: string,
): Promise<GuardianOption[]> {
  const auth = await requireAnyPermission(STUDENTS_STAFF_READ_PERMISSIONS);
  if (!auth.ok) return [];
  return searchGuardians(query);
}

export async function transferStudentBranchAction(
  id: string,
  raw: unknown,
): Promise<ActionResult> {
  const auth = await requireAnyPermission(STUDENTS_TRANSFER_PERMISSIONS);
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = transferBranchSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message: "Please fix the highlighted transfer fields.",
      fieldErrors,
    };
  }

  try {
    const existing = await getStudentById(id);
    if (!existing) return { ok: false, message: "Student not found." };
    const sourceBranch = resolveStudentBranch(existing);
    if (
      !canApproveStudentTransfer(auth.user, sourceBranch, parsed.data.targetBranch)
    ) {
      return {
        ok: false,
        message: "You are not authorized to approve transfers for these branches.",
      };
    }
    const result = await transferStudentBranch(id, parsed.data);
    if (!result.ok) return { ok: false, message: result.message };
  } catch {
    return { ok: false, message: "Could not transfer student. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

