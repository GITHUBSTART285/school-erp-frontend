import { z } from "zod";

/**
 * Normalizes a branch code consistently before validation and uniqueness checks.
 * Example: " main_01 " -> "MAIN-01".
 */
export function normalizeBranchCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

const optionalTrimmedString = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

export const branchCodeSchema = z
  .string()
  .transform(normalizeBranchCode)
  .pipe(
    z
      .string()
      .min(2, "Branch code must be at least 2 characters.")
      .max(20, "Branch code must be 20 characters or fewer.")
      .regex(
        /^[A-Z0-9][A-Z0-9-]*[A-Z0-9]$/,
        "Branch code may contain only uppercase letters, numbers, and hyphens.",
      ),
  );

export const branchAddressSchema = z
  .object({
    line1: optionalTrimmedString(120, "Address line 1"),
    line2: optionalTrimmedString(120, "Address line 2"),
    postalCode: z
      .string()
      .trim()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : undefined))
      .refine(
        (value) => value === undefined || /^\d{6}$/.test(value),
        "Enter a valid 6-digit postal code.",
      ),
  })
  .strict();

export const branchContactSchema = z
  .object({
    phone: z
      .string()
      .trim()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : undefined))
      .refine(
        (value) => value === undefined || /^[6-9]\d{9}$/.test(value),
        "Enter a valid 10-digit Indian mobile number starting with 6-9.",
      ),
    email: z
      .string()
      .trim()
      .optional()
      .transform((value) =>
        value && value.length > 0 ? value.toLowerCase() : undefined,
      )
      .refine(
        (value) =>
          value === undefined || z.email().safeParse(value).success,
        "Enter a valid email address.",
      ),
  })
  .strict();

const branchEditableFields = {
  name: z
    .string()
    .trim()
    .min(2, "Branch name must be at least 2 characters.")
    .max(100, "Branch name must be 100 characters or fewer."),
  code: branchCodeSchema,
  regionId: z.string().trim().min(1, "Select a region."),
  cityId: z.string().trim().min(1, "Select a city."),
  address: branchAddressSchema.optional(),
  contact: branchContactSchema.optional(),
};

/**
 * Strict schema prevents clients from injecting immutable `id`, `organizationId`,
 * `isActive`, `createdAt`, or `updatedAt` fields during branch creation.
 */
export const createBranchSchema = z.object(branchEditableFields).strict();

/**
 * Strict schema prevents clients from mutating immutable `id`, `organizationId`,
 * `createdAt`, or `updatedAt` fields during branch updates.
 */
export const updateBranchSchema = z.object(branchEditableFields).strict();

export const branchStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;
export type BranchStatusInput = z.infer<typeof branchStatusSchema>;
