import { z } from "zod";
import { userRolesSchema } from "@/schemas/rbac/rbac.schema";

export const studentIdLinkSchema = z.string().trim().nullable().optional();

export const linkedStudentIdsSchema = z
  .array(z.string().trim().min(1, "Student ID cannot be empty."))
  .transform((ids) => Array.from(new Set(ids)))
  .optional();

export const assignedRegionIdsSchema = z
  .array(z.string().trim().min(1, "Region ID cannot be empty."))
  .transform((ids) => Array.from(new Set(ids)))
  .optional();

export function validateAssignedRegionsForRole(
  data: {
    roles: readonly string[];
    assignedRegionIds?: readonly string[];
  },
  ctx: z.RefinementCtx,
): void {
  const role = data.roles.length === 1 ? data.roles[0] : null;
  const hasRegions =
    Array.isArray(data.assignedRegionIds) && data.assignedRegionIds.length > 0;
  if (role !== "CITY_REGIONAL_HEAD" && hasRegions) {
    ctx.addIssue({
      code: "custom",
      path: ["assignedRegionIds"],
      message:
        "Assigned regions are only allowed for City / Regional Head accounts.",
    });
  }
}

export function validateStudentLinkFieldsForRole(
  data: {
    roles: readonly string[];
    studentId?: string | null;
    linkedStudentIds?: readonly string[];
  },
  ctx: z.RefinementCtx,
): void {
  const role = data.roles.length === 1 ? data.roles[0] : null;
  const hasStudentId =
    typeof data.studentId === "string" && data.studentId.trim().length > 0;
  const hasLinkedStudentIds =
    Array.isArray(data.linkedStudentIds) && data.linkedStudentIds.length > 0;

  if (role === "STUDENT") {
    if (hasLinkedStudentIds) {
      ctx.addIssue({
        code: "custom",
        path: ["linkedStudentIds"],
        message:
          "Multiple linked students are only allowed for Parent / Guardian accounts.",
      });
    }
    return;
  }

  if (role === "PARENT_GUARDIAN") {
    if (hasStudentId) {
      ctx.addIssue({
        code: "custom",
        path: ["studentId"],
        message: "Single student ID is only allowed for Student accounts.",
      });
    }
    return;
  }

  if (hasStudentId) {
    ctx.addIssue({
      code: "custom",
      path: ["studentId"],
      message: "Student linkage is only allowed for Student accounts.",
    });
  }
  if (hasLinkedStudentIds) {
    ctx.addIssue({
      code: "custom",
      path: ["linkedStudentIds"],
      message:
        "Linked students are only allowed for Parent / Guardian accounts.",
    });
  }
}

export const registerUserSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(80, "Full name must be 80 characters or fewer."),

    email: z
      .string()
      .trim()
      .min(1, "Email address is required.")
      .pipe(z.email("Enter a valid email address.")),

    mobileNumber: z
      .string()
      .trim()
      .regex(
        /^[6-9]\d{9}$/,
        "Enter a valid 10-digit Indian mobile number starting with 6-9.",
      ),

    loginId: z
      .string()
      .trim()
      .min(1, "Login ID is required.")
      .max(60, "Login ID must be 60 characters or fewer."),

    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be 128 characters or fewer.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/\d/, "Include at least one number.")
      .regex(/[^A-Za-z0-9]/, "Include at least one special character."),

    confirmPassword: z.string().min(1, "Confirm your password."),

    roles: userRolesSchema,

    branchId: z.string().trim().min(1, "Select a school branch."),

    studentId: studentIdLinkSchema,

    linkedStudentIds: linkedStudentIdsSchema,

    assignedRegionIds: assignedRegionIdsSchema,
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
    validateStudentLinkFieldsForRole(data, ctx);
    validateAssignedRegionsForRole(data, ctx);
  });

export type RegisterUserInput = z.infer<typeof registerUserSchema>;
