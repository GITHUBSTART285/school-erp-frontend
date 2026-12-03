import { z } from "zod";

export const CLASS_NAMES = Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`) as [
  string,
  ...string[],
];
export const SECTIONS = ["A", "B", "C", "D"] as const;

export const studentSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80, "Name is too long"),
  className: z.enum(CLASS_NAMES, { message: "Select a class" }),
  section: z.enum(SECTIONS, { message: "Select a section" }),
  gender: z.enum(["Male", "Female"], { message: "Select gender" }),
  guardian: z.string().trim().min(2, "Guardian name is required").max(80, "Name is too long"),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
  status: z.enum(["active", "inactive"]),
});

export type StudentInput = z.infer<typeof studentSchema>;