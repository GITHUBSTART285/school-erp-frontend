import type {
  AdmissionBranch,
  AdmissionInput,
  Counselor,
  EnquiryStatus,
  EnquiryType,
  FollowUpInput,
  LeadSource,
} from "@/features/admissions/schemas/admission.schema";

export type {
  AdmissionBranch,
  AdmissionInput,
  Counselor,
  EnquiryStatus,
  EnquiryType,
  FollowUpInput,
  LeadSource,
};

export type AdmissionFollowUp = {
  id: string;
  note: string;
  status: EnquiryStatus;
  nextReminderDate?: string | null;
  createdAt: string;
};

export type AdmissionEnquiry = AdmissionInput & {
  id: string;
  enquiryNo: string;
  createdAt: string;
  status?: EnquiryStatus;
  followUps?: AdmissionFollowUp[];
  convertedStudentId?: string | null;
  convertedAt?: string | null;
};
