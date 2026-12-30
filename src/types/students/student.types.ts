import type {
  StudentBranch,
  StudentCategory,
  StudentDocumentMeta,
  StudentInput,
} from "@/schemas/students/student.schema";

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
  newRollNumber?: number;
  approvedBy?: string;
};
export type Student = Omit<StudentInput, "category" | "branch"> & {
  organizationId?: string | null;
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