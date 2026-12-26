import type {
  StudentBranch,
  StudentCategory,
  StudentDocumentMeta,
  StudentInput,
} from "@/features/students/schemas/student.schema";

export type { StudentBranch, StudentCategory, StudentInput };
export type StudentDocument = StudentDocumentMeta & {
  id: string;
  uploadedAt: string;
};
export type BranchTransferRecord = {
  id: string;
  fromBranch: StudentBranch;
  toBranch: StudentBranch;
  transferredAt: string;
  reason: string;
  previousRollNumber: number;
};
export type Student = Omit<StudentInput, "category" | "branch"> & {
  category?: StudentCategory;
  branch?: StudentBranch;
  id: string;
  admissionNo: string;
  rollNumber: number;
  deletedAt?: string | null;
  withdrawnAt?: string | null;
  withdrawalReason?: string | null;
  documents?: StudentDocument[];
  transferHistory?: BranchTransferRecord[];
};