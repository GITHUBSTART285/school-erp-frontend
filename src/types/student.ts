import type { StudentInput } from "@/lib/validations/student";

export type { StudentInput };
export type Student = StudentInput & { id: string; admissionNo: string };