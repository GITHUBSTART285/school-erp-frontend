import { z } from "zod";
import {
  CLASS_NAMES,
  DEMO_BRANCHES,
  getTodayIsoDate,
} from "@/features/students/schemas/student.schema";

export { CLASS_NAMES, DEMO_BRANCHES, getTodayIsoDate };

export const ENQUIRY_TYPES = ["Walk-in", "Phone", "Online"] as const;

export const ENQUIRY_STATUSES = [
  "New",
  "Contacted",
  "Interaction scheduled",
  "Interaction done",
  "Confirmed",
  "Not interested",
] as const;

export const ENTRANCE_STATUSES = [
  "Not required",
  "Scheduled",
  "Passed",
  "Failed",
] as const;

export const LEAD_SOURCES = [
  "Newspaper",
  "Website",
  "Referral",
  "Social media",
  "Other",
] as const;

export const COUNSELORS = ["Counselor 1", "Counselor 2"] as const;

function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(0);
  parsed.setUTCFullYear(year, month - 1, day);
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export const admissionSchema = z.object({
  branch: z.enum(DEMO_BRANCHES, {
    message: "Select a branch",
  }),

  enquiryType: z.enum(ENQUIRY_TYPES, {
    message: "Select enquiry type",
  }),

  childName: z
    .string()
    .trim()
    .min(2, "Child name must be at least 2 characters.")
    .max(80, "Child name must be 80 characters or fewer."),

  parentName: z
    .string()
    .trim()
    .min(2, "Parent name must be at least 2 characters.")
    .max(80, "Parent name must be 80 characters or fewer."),

  phone: z
    .string()
    .trim()
    .regex(
      /^[6-9]\d{9}$/,
      "Enter a valid 10-digit Indian mobile number starting with 6-9.",
    ),

  targetClass: z.enum(CLASS_NAMES, {
    message: "Select target class",
  }),

  leadSource: z.enum(LEAD_SOURCES, {
    message: "Select lead source",
  }),

  assignedCounselor: z.enum(COUNSELORS, {
    message: "Select assigned counselor",
  }),
});

export const followUpSchema = z
  .object({
    note: z
      .string()
      .trim()
      .min(5, "Follow-up note must be at least 5 characters.")
      .max(300, "Follow-up note must be 300 characters or fewer."),

    status: z.enum(ENQUIRY_STATUSES, {
      message: "Select a status",
    }),

    nextReminderDate: z
      .string()
      .trim()
      .optional()
      .refine(
        (value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value),
        "Select a valid reminder date.",
      )
      .refine(
        (value) => !value || isValidCalendarDate(value),
        "Select a valid reminder date.",
      )
      .refine(
        (value) => !value || value >= getTodayIsoDate(),
        "Reminder date must be today or later.",
      ),
  })
  .superRefine((data, ctx) => {
    if (data.status === "Not interested" && data.nextReminderDate) {
      ctx.addIssue({
        code: "custom",
        path: ["nextReminderDate"],
        message: "Reminders are not allowed for Not interested enquiries.",
      });
    }
  });

export const entranceStatusSchema = z.object({
  entranceStatus: z.enum(ENTRANCE_STATUSES, {
    message: "Select entrance status",
  }),
});

export type AdmissionBranch = (typeof DEMO_BRANCHES)[number];
export type EnquiryType = (typeof ENQUIRY_TYPES)[number];
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];
export type EntranceStatus = (typeof ENTRANCE_STATUSES)[number];
export type LeadSource = (typeof LEAD_SOURCES)[number];
export type Counselor = (typeof COUNSELORS)[number];
export type AdmissionInput = z.infer<typeof admissionSchema>;
export type FollowUpInput = z.infer<typeof followUpSchema>;
export type EntranceStatusInput = z.infer<typeof entranceStatusSchema>;
