import { z } from "zod";
import {
  CLASS_NAMES,
  DEMO_BRANCHES,
} from "@/features/students/schemas/student.schema";

export { CLASS_NAMES, DEMO_BRANCHES };

export const ENQUIRY_TYPES = ["Walk-in", "Phone", "Online"] as const;

export const LEAD_SOURCES = [
  "Newspaper",
  "Website",
  "Referral",
  "Social media",
  "Other",
] as const;

export const COUNSELORS = ["Counselor 1", "Counselor 2"] as const;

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

export type AdmissionBranch = (typeof DEMO_BRANCHES)[number];
export type EnquiryType = (typeof ENQUIRY_TYPES)[number];
export type LeadSource = (typeof LEAD_SOURCES)[number];
export type Counselor = (typeof COUNSELORS)[number];
export type AdmissionInput = z.infer<typeof admissionSchema>;
