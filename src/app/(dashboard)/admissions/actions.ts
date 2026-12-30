"use server";

import { updateTag } from "next/cache";
import {
  admissionSchema,
  entranceStatusSchema,
  followUpSchema,
} from "@/schemas/admissions/admission.schema";
import {
  addAdmissionFollowUp,
  createAdmission,
  getAdmissionById,
  markAdmissionConverted,
  updateAdmission,
  updateAdmissionEntranceStatus,
} from "@/services/admissions/admissions.service";
import { requireAuth } from "@/lib/route-guard";
import { hasRole } from "@/lib/rbac";
import { studentSchema } from "@/schemas/students/student.schema";
import { resolveStudentScope } from "@/services/students/students.queries";
import { createStudent } from "@/services/students/students.service";
import type { ActionResult } from "@/types/action-result";



// TODO (auth step): add role check before production.
async function requireAdmissionsAdmin() {
  const auth = await requireAuth();
  if (!auth.ok) return auth;
  if (!hasRole(auth.user, "SUPER_GROUP_ADMIN")) {
    return {
      ok: false as const,
      message: "You do not have permission to manage admissions.",
    };
  }
  return auth;
}


export async function saveAdmissionAction(
  id: string | null,
  raw: unknown,
): Promise<ActionResult> {
  const auth = await requireAdmissionsAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = admissionSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors,
    };
  }

  try {
    if (id) {
      const existing = await getAdmissionById(id);
      if (!existing) return { ok: false, message: "Enquiry not found." };
      const updated = await updateAdmission(id, parsed.data);
      if (!updated) return { ok: false, message: "Enquiry not found." };
    } else {
      await createAdmission(parsed.data);
    }
  } catch {
    return { ok: false, message: "Could not save enquiry. Please try again." };
  }

  updateTag("admissions");
  return { ok: true };
}

export async function addFollowUpAction(
  enquiryId: string,
  raw: unknown,
): Promise<ActionResult> {
  const auth = await requireAdmissionsAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = followUpSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message: "Please fix the highlighted follow-up fields.",
      fieldErrors,
    };
  }

  try {
    const result = await addAdmissionFollowUp(enquiryId, parsed.data);
    if (!result.ok) return { ok: false, message: result.message };
  } catch {
    return {
      ok: false,
      message: "Could not save follow-up. Please try again.",
    };
  }

  updateTag("admissions");
  return { ok: true };
}

export async function updateEntranceStatusAction(
  enquiryId: string,
  raw: unknown,
): Promise<ActionResult> {
  const auth = await requireAdmissionsAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = entranceStatusSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ?? "Select a valid entrance status.",
      fieldErrors,
    };
  }

  try {
    const result = await updateAdmissionEntranceStatus(
      enquiryId,
      parsed.data.entranceStatus,
    );
    if (!result.ok) return { ok: false, message: result.message };
  } catch {
    return {
      ok: false,
      message: "Could not update entrance status. Please try again.",
    };
  }

  updateTag("admissions");
  return { ok: true };
}

export async function convertEnquiryAction(
  enquiryId: string,
  raw: unknown,
): Promise<ActionResult> {
  const auth = await requireAdmissionsAdmin();
  if (!auth.ok) return { ok: false, message: auth.message };

  const parsed = studentSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors,
    };
  }

  try {
    const enquiry = await getAdmissionById(enquiryId);
    if (!enquiry) {
      return { ok: false, message: "Enquiry not found." };
    }
    if (enquiry.convertedStudentId) {
      return {
        ok: false,
        message: "This enquiry has already been converted to a student.",
      };
    }
    if ((enquiry.status ?? "New") !== "Confirmed") {
      return {
        ok: false,
        message: "Only Confirmed enquiries can be converted to a student.",
      };
    }

    const scopeRes = resolveStudentScope(auth.user);
    if (!scopeRes.ok) {
      return { ok: false, message: scopeRes.message };
    }
    if (!scopeRes.data.allowedBranches.includes(parsed.data.branch)) {
      return {
        ok: false,
        message: "You are not authorized to add students in this branch.",
        fieldErrors: { branch: "Select a branch within your authorized scope." },
      };
    }

    // Reuse existing student creation logic so admissionNo and rollNumber match Students.
    const studentRes = await createStudent(parsed.data, scopeRes.data);
    if (!studentRes.ok) {
      return { ok: false, message: studentRes.message };
    }
    const marked = await markAdmissionConverted(enquiryId, studentRes.data.id);
    if (!marked.ok) {
      return { ok: false, message: marked.message };
    }
  } catch {
    return {
      ok: false,
      message: "Could not convert enquiry to student. Please try again.",
    };
  }

  updateTag("students");
  updateTag("admissions");
  return { ok: true };
}
