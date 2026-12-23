import type { StudentInput } from "@/features/students/schemas/student.schema";

export type { StudentInput };
export type Student = StudentInput & { id: string; admissionNo: string };