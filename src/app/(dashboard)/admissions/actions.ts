"use server";

import { updateTag } from "next/cache";
import {
  admissionSchema,
  entranceStatusSchema,
  followUpSchema,
} from "@/features/admissions/schemas/admission.schema";
import {
  addAdmissionFollowUp,
  createAdmission,
  getAdmissionById,
  markAdmissionConverted,
  updateAdmission,
  updateAdmissionEntranceStatus,
} from "@/features/admissions/services/admissions.service";
import { studentSchema } from "@/features/students/schemas/student.schema";
import { createStudent } from "@/features/students/services/students.service";

export type ActionResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

// TODO (auth step): add role check before production.

export async function saveAdmissionAction(
  id: string | null,
  raw: unknown,
): Promise<ActionResult> {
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

    // Reuse existing student creation logic so admissionNo and rollNumber match Students.
    const student = await createStudent(parsed.data);
    const marked = await markAdmissionConverted(enquiryId, student.id);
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
