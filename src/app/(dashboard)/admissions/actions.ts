"use server";

import { revalidatePath, updateTag } from "next/cache";
import {
  admissionSchema,
  entranceStatusSchema,
  followUpSchema,
} from "@/schemas/admissions/admission.schema";
import { resolveAdmissionScope } from "@/services/admissions/admissions.queries";
import {
  addAdmissionFollowUp,
  createAdmission,
  getAdmissionById,
  markAdmissionConverted,
  updateAdmission,
  updateAdmissionEntranceStatus,
  type AdmissionScope,
  type AdmissionServiceErrorCode,
} from "@/services/admissions/admissions.service";
import { isDevAuthEnabled } from "@/services/dev/dev-auth.store";
import { getCurrentUser } from "@/lib/auth-session";
import { hasRole } from "@/lib/rbac";
import { zodIssuesToFieldErrors } from "@/lib/validation";
import { studentSchema } from "@/schemas/students/student.schema";
import { resolveStudentScope } from "@/services/students/students.queries";
import { createStudent } from "@/services/students/students.service";
import type { ActionResult } from "@/types/action-result";
import type { AuthUser } from "@/types/rbac/rbac.types";

export type AdmissionActionResult = ActionResult<
  undefined,
  AdmissionServiceErrorCode
>;

const UNAVAILABLE_MESSAGE =
  "Admissions service is not connected yet. Demo storage is disabled in production.";

async function requireAdmissionsAdmin(): Promise<
  | { ok: true; user: AuthUser; scope: AdmissionScope }
  | { ok: false; code: AdmissionServiceErrorCode; message: string }
> {
  if (!isDevAuthEnabled()) {
    return { ok: false, code: "UNAVAILABLE", message: UNAVAILABLE_MESSAGE };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, code: "UNAUTHENTICATED", message: "Authentication required." };
  }
  if (!hasRole(user, "SUPER_GROUP_ADMIN")) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You do not have permission to manage admissions.",
    };
  }

  const scopeRes = resolveAdmissionScope(user);
  if (!scopeRes.ok) {
    return scopeRes;
  }

  return { ok: true, user, scope: scopeRes.data };
}

function revalidateAdmissions(enquiryId?: string | null) {
  revalidatePath("/admissions");
  if (enquiryId) {
    revalidatePath(`/admissions/${enquiryId}`);
  }
  revalidatePath("/dashboard");
}

export async function saveAdmissionAction(
  id: string | null,
  raw: unknown,
): Promise<AdmissionActionResult> {
  const auth = await requireAdmissionsAdmin();
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  const parsed = admissionSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted fields.",
      fieldErrors: zodIssuesToFieldErrors(parsed.error.issues),
    };
  }

  if (!auth.scope.allowedBranches.includes(parsed.data.branch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to manage enquiries in this branch.",
      fieldErrors: { branch: "Select a branch within your authorized scope." },
    };
  }

  try {
    if (id) {
      const existing = await getAdmissionById(id, auth.scope);
      if (!existing.ok) {
        return { ok: false, code: existing.code, message: existing.message };
      }
      const updated = await updateAdmission(id, parsed.data, auth.scope);
      if (!updated.ok) {
        return { ok: false, code: updated.code, message: updated.message };
      }
    } else {
      const created = await createAdmission(parsed.data, auth.scope);
      if (!created.ok) {
        return { ok: false, code: created.code, message: created.message };
      }
    }
  } catch {
    return { ok: false, message: "Could not save enquiry. Please try again." };
  }

  revalidateAdmissions(id);
  return { ok: true };
}

export async function addFollowUpAction(
  enquiryId: string,
  raw: unknown,
): Promise<AdmissionActionResult> {
  const auth = await requireAdmissionsAdmin();
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  const parsed = followUpSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted follow-up fields.",
      fieldErrors: zodIssuesToFieldErrors(parsed.error.issues),
    };
  }

  try {
    const result = await addAdmissionFollowUp(enquiryId, parsed.data, auth.scope);
    if (!result.ok) {
      return { ok: false, code: result.code, message: result.message };
    }
  } catch {
    return {
      ok: false,
      message: "Could not save follow-up. Please try again.",
    };
  }

  revalidateAdmissions(enquiryId);
  return { ok: true };
}

export async function updateEntranceStatusAction(
  enquiryId: string,
  raw: unknown,
): Promise<AdmissionActionResult> {
  const auth = await requireAdmissionsAdmin();
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  const parsed = entranceStatusSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message:
        parsed.error.issues[0]?.message ?? "Select a valid entrance status.",
      fieldErrors: zodIssuesToFieldErrors(parsed.error.issues),
    };
  }

  try {
    const result = await updateAdmissionEntranceStatus(
      enquiryId,
      parsed.data.entranceStatus,
      auth.scope,
    );
    if (!result.ok) {
      return { ok: false, code: result.code, message: result.message };
    }
  } catch {
    return {
      ok: false,
      message: "Could not update entrance status. Please try again.",
    };
  }

  revalidateAdmissions(enquiryId);
  return { ok: true };
}

export async function convertEnquiryAction(
  enquiryId: string,
  raw: unknown,
): Promise<AdmissionActionResult> {
  const auth = await requireAdmissionsAdmin();
  if (!auth.ok) return { ok: false, code: auth.code, message: auth.message };

  const parsed = studentSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted fields.",
      fieldErrors: zodIssuesToFieldErrors(parsed.error.issues),
    };
  }

  try {
    const enquiryRes = await getAdmissionById(enquiryId, auth.scope);
    if (!enquiryRes.ok) {
      return { ok: false, code: enquiryRes.code, message: enquiryRes.message };
    }
    const enquiry = enquiryRes.data;
    if (enquiry.convertedStudentId) {
      return {
        ok: false,
        code: "CONFLICT",
        message: "This enquiry has already been converted to a student.",
      };
    }
    if ((enquiry.status ?? "New") !== "Confirmed") {
      return {
        ok: false,
        code: "VALIDATION",
        message: "Only Confirmed enquiries can be converted to a student.",
      };
    }

    const scopeRes = resolveStudentScope(auth.user);
    if (!scopeRes.ok) {
      return { ok: false, code: scopeRes.code, message: scopeRes.message };
    }
    if (
      !auth.scope.allowedBranches.includes(parsed.data.branch) ||
      !scopeRes.data.allowedBranches.includes(parsed.data.branch)
    ) {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "You are not authorized to add students in this branch.",
        fieldErrors: { branch: "Select a branch within your authorized scope." },
      };
    }

    // Reuse existing student creation logic so admissionNo and rollNumber match Students.
    const studentRes = await createStudent(parsed.data, scopeRes.data);
    if (!studentRes.ok) {
      return { ok: false, code: studentRes.code, message: studentRes.message };
    }
    const marked = await markAdmissionConverted(
      enquiryId,
      studentRes.data.id,
      auth.scope,
    );
    if (!marked.ok) {
      return { ok: false, code: marked.code, message: marked.message };
    }
  } catch {
    return {
      ok: false,
      message: "Could not convert enquiry to student. Please try again.",
    };
  }

  updateTag("students");
  revalidateAdmissions(enquiryId);
  return { ok: true };
}
