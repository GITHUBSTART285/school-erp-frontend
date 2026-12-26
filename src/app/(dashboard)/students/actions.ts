"use server";

import { updateTag } from "next/cache";
import {
  DEMO_BRANCHES,
  promoteStudentsSchema,
  studentDocumentMetaSchema,
  studentSchema,
  transferBranchSchema,
  withdrawStudentSchema,
} from "@/features/students/schemas/student.schema";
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
} from "@/features/students/services/students.service";
import type { Student, StudentBranch } from "@/features/students/types/student.types";

export type ActionResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

// TODO (auth step): yahan role check lagega, jaise await requireRole(["admin"]).

export async function saveStudentAction(id: string | null, raw: unknown): Promise<ActionResult> {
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
      const currentBranch: StudentBranch =
        existing.branch && DEMO_BRANCHES.includes(existing.branch)
          ? existing.branch
          : DEMO_BRANCHES[0];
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
  try {
    const existing = await getStudentById(studentId);
    if (!existing) return { ok: false, message: "Student not found." };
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
  try {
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
  return getActiveStudentsByClassSection(className, section, branch);
}

export async function promoteStudentsAction(raw: unknown): Promise<ActionResult> {
  const parsed = promoteStudentsSchema.safeParse(raw);
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message ?? "Please review the promotion details.";
    return { ok: false, message: firstMessage };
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
  return searchGuardians(query);
}

export async function transferStudentBranchAction(
  id: string,
  raw: unknown,
): Promise<ActionResult> {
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
    const result = await transferStudentBranch(id, parsed.data);
    if (!result.ok) return { ok: false, message: result.message };
  } catch {
    return { ok: false, message: "Could not transfer student. Please try again." };
  }

  updateTag("students");
  return { ok: true };
}

