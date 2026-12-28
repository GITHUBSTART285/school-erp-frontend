
import { z } from "zod";

export const attendanceSchema = z.object({
  studentId: z.string().min(1, "Student is required"),

  date: z.string().min(1, "Date is required"),

  status: z.enum(["PRESENT", "ABSENT", "LATE", "LEAVE"]),

  remarks: z.string().max(250, "Remarks cannot exceed 250 characters").optional(),
});

export type AttendanceFormValues = z.infer<typeof attendanceSchema>;
