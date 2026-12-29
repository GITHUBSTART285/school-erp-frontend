import { z } from "zod";

const optionalTrimmedString = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

export const organizationAddressSchema = z
  .object({
    line1: optionalTrimmedString(120, "Address line 1"),
    line2: optionalTrimmedString(120, "Address line 2"),
    city: optionalTrimmedString(80, "City"),
    state: optionalTrimmedString(80, "State"),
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

export const organizationContactSchema = z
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
        (value) => value === undefined || z.email().safeParse(value).success,
        "Enter a valid official email address.",
      ),
  })
  .strict();

/**
 * Strict schema prevents clients from injecting or mutating immutable/server-managed
 * fields such as `id`, `organizationId`, `code`, `ownerId`, `isActive`, `createdAt`,
 * or `updatedAt` when editing the organization profile.
 */
export const updateOrganizationProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Organization name must be at least 2 characters.")
      .max(120, "Organization name must be 120 characters or fewer."),
    address: organizationAddressSchema.optional(),
    contact: organizationContactSchema.optional(),
  })
  .strict();

export type UpdateOrganizationProfileInput = z.infer<
  typeof updateOrganizationProfileSchema
>;

export function normalizeRegionCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

const regionCodeSchema = z
  .string()
  .transform(normalizeRegionCode)
  .pipe(
    z
      .string()
      .min(2, "Region code must be at least 2 characters.")
      .max(20, "Region code must be 20 characters or fewer.")
      .regex(
        /^[A-Z0-9][A-Z0-9-]*[A-Z0-9]$/,
        "Region code may contain only uppercase letters, numbers, and hyphens.",
      ),
  );

const regionFields = {
  name: z
    .string()
    .trim()
    .min(2, "Region name must be at least 2 characters.")
    .max(80, "Region name must be 80 characters or fewer."),
  code: regionCodeSchema,
};

export const createRegionSchema = z.object(regionFields).strict();
export const updateRegionSchema = z.object(regionFields).strict();

const cityFields = {
  name: z
    .string()
    .trim()
    .min(2, "City name must be at least 2 characters.")
    .max(80, "City name must be 80 characters or fewer."),
  regionId: z.string().trim().min(1, "Select a region."),
};

export const createCitySchema = z.object(cityFields).strict();
export const updateCitySchema = z.object(cityFields).strict();

export type CreateRegionInput = z.infer<typeof createRegionSchema>;
export type UpdateRegionInput = z.infer<typeof updateRegionSchema>;
export type CreateCityInput = z.infer<typeof createCitySchema>;
export type UpdateCityInput = z.infer<typeof updateCitySchema>;
