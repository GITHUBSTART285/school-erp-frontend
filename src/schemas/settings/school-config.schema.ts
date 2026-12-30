import { z } from "zod";

export const EDUCATION_BOARDS = [
  "CBSE",
  "ICSE",
  "State Board",
  "IB",
  "Other",
] as const;

export const DATE_FORMATS = ["DD/MM/YYYY", "YYYY-MM-DD"] as const;
export const WEEK_START_DAYS = ["Monday", "Sunday"] as const;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export const centralSchoolSettingsSchema = z
  .object({
    educationBoard: z.enum(EDUCATION_BOARDS),
    dateFormat: z.enum(DATE_FORMATS),
    weekStartDay: z.enum(WEEK_START_DAYS),
    attendanceCutOffTime: z
      .string()
      .trim()
      .regex(TIME_24H_RE, "Enter cut-off time in 24-hour HH:MM format."),
  })
  .strict();

export const academicYearSchema = z
  .object({
    label: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}$/, "Use YYYY-YY format (for example 2027-28)."),
    startDate: z
      .string()
      .trim()
      .refine(isValidIsoDate, "Enter a valid start date (YYYY-MM-DD)."),
    endDate: z
      .string()
      .trim()
      .refine(isValidIsoDate, "Enter a valid end date (YYYY-MM-DD)."),
  })
  .strict()
  .refine((data) => data.startDate < data.endDate, {
    message: "End date must be after start date.",
    path: ["endDate"],
  });

export const policyKeySchema = z.enum([
  "holidays",
  "education_board",
  "fee_slabs",
  "tax_rules",
  "transport_routes",
  "security_single_role",
  "audit_retention",
]);

export const updateCentralPolicySchema = z
  .object({
    key: policyKeySchema,
    value: z
      .string()
      .trim()
      .min(2, "Policy value must be at least 2 characters.")
      .max(240, "Policy value must be 240 characters or fewer."),
    isLocked: z.boolean(),
  })
  .strict();

export const branchPolicyOverrideSchema = z
  .object({
    branchId: z.string().trim().min(1, "Select a branch."),
    policyKey: policyKeySchema,
    value: z
      .string()
      .trim()
      .min(2, "Override value must be at least 2 characters.")
      .max(240, "Override value must be 240 characters or fewer."),
    reason: z
      .string()
      .trim()
      .min(5, "Reason must be at least 5 characters.")
      .max(200, "Reason must be 200 characters or fewer."),
  })
  .strict();

export type CentralSchoolSettingsInput = z.infer<
  typeof centralSchoolSettingsSchema
>;
export type AcademicYearInput = z.infer<typeof academicYearSchema>;
export type UpdateCentralPolicyInput = z.infer<typeof updateCentralPolicySchema>;
export type BranchPolicyOverrideInput = z.infer<
  typeof branchPolicyOverrideSchema
>;
