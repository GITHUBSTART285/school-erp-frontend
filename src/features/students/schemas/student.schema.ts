import { z } from "zod";

export const CLASS_NAMES = Array.from(
  { length: 12 },
  (_, i) => `Class ${i + 1}`
) as [string, ...string[]];

export const SECTIONS = ["A", "B", "C", "D"] as const;

export const studentSchema = z.object({
  name: z.string().trim().min(2).max(80),

  className: z.enum(CLASS_NAMES, {
    message: "Select a class",
  }),

  section: z.enum(SECTIONS, {
    message: "Select a section",
  }),

  gender: z.enum(["Male", "Female"], {
    message: "Select gender",
  }),

  guardian: z.string().trim().min(2).max(80),

  phone: z.string().trim().regex(/^[6-9]\d{9}$/),

  status: z.enum(["active", "inactive"]),
});

export type StudentInput = z.infer<typeof studentSchema>;