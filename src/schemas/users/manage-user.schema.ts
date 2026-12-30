import { z } from "zod";
import { userRolesSchema } from "@/schemas/rbac/rbac.schema";
import {
  assignedRegionIdsSchema,
  linkedStudentIdsSchema,
  studentIdLinkSchema,
  validateAssignedRegionsForRole,
  validateStudentLinkFieldsForRole,
} from "@/schemas/users/register-user.schema";

export const updateUserSchema = z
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

    roles: userRolesSchema,

    branchId: z.string().trim().min(1, "Select a school branch."),

    studentId: studentIdLinkSchema,

    linkedStudentIds: linkedStudentIdsSchema,

    assignedRegionIds: assignedRegionIdsSchema,
  })
  .superRefine((data, ctx) => {
    validateStudentLinkFieldsForRole(data, ctx);
    validateAssignedRegionsForRole(data, ctx);
  });

export const resetUserPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be 128 characters or fewer.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/\d/, "Include at least one number.")
      .regex(/[^A-Za-z0-9]/, "Include at least one special character."),

    confirmPassword: z.string().min(1, "Confirm the new password."),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
    }
  });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ResetUserPasswordInput = z.infer<typeof resetUserPasswordSchema>;
