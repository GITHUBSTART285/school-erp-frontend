import type {
  Student,
  StudentBranch,
  StudentCategory,
} from "@/types/students/student.types";

export type StudentQuery = {
  q?: string;
  className?: string;
  branch?: StudentBranch;
  page?: number;
  pageSize?: number;
};

export type StudentPage = {
  items: Student[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type StudentServiceErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "CONFLICT"
  | "UNAVAILABLE";

export type StudentServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: StudentServiceErrorCode; message: string };

export type StudentScope = {
  organizationId: string;
  allowedBranches: readonly StudentBranch[];
};

export type ArchiveStudentResult =
  | { ok: true; data: { id: string }; deactivatedAccountId?: string | null }
  | { ok: false; code: StudentServiceErrorCode; message: string };

export type PromoteStudentsResult =
  | { ok: true; count: number }
  | { ok: false; code: StudentServiceErrorCode; message: string };

export type TransferStudentBranchResult =
  | { ok: true; student: Student; syncedAccountId?: string | null }
  | { ok: false; code: StudentServiceErrorCode; message: string };

export type WithdrawStudentResult =
  | { ok: true; student: Student }
  | { ok: false; code: StudentServiceErrorCode; message: string };

export type GuardianOption = {
  id: string;
  name: string;
  phone: string;
  studentCount: number;
};

export type ParentSummary = {
  id: string;
  name: string;
  phone: string;
  children: {
    id: string;
    name: string;
    admissionNo: string;
    className: string;
    section: string;
    withdrawnAt?: string | null;
  }[];
};

export type RegisterGender = Student["gender"];
export type RegisterCategoryKey = StudentCategory | "Not set";

export type StudentRegisterRow = {
  key: string;
  className: string;
  section: string;
  total: number;
  genders: Record<RegisterGender, number>;
  categories: Record<RegisterCategoryKey, number>;
};
