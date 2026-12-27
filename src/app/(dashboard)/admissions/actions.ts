"use server";

import { updateTag } from "next/cache";
import {
  admissionSchema,
  followUpSchema,
} from "@/features/admissions/schemas/admission.schema";
import {
  addAdmissionFollowUp,
  createAdmission,
  getAdmissionById,
  updateAdmission,
} from "@/features/admissions/services/admissions.service";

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
