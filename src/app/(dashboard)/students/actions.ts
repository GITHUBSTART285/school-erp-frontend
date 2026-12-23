"use server";

import { updateTag } from "next/cache";
import { studentSchema } from "@/features/students/schemas/student.schema";
import { createStudent, deleteStudent, updateStudent } from "@/features/students/services/students.service";

export type ActionResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

// TODO (auth step): yahan role check lagega, jaise await requireRole(["admin"]).

export async function saveStudentAction(id: string | null, raw: unknown): Promise<ActionResult> {
  const parsed = studentSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors };
  }

  try {
    if (id) {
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

