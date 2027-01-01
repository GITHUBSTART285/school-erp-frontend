import type {
  AdmissionBranch,
  AdmissionInput,
  Counselor,
  EnquiryStatus,
  EnquiryType,
  EntranceStatus,
  EntranceStatusInput,
  FollowUpInput,
  LeadSource,
} from "@/schemas/admissions/admission.schema";

export type {
  AdmissionBranch,
  AdmissionInput,
  Counselor,
  EnquiryStatus,
  EnquiryType,
  EntranceStatus,
  EntranceStatusInput,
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
  organizationId?: string | null;
  createdAt: string;
  status?: EnquiryStatus;
  entranceStatus?: EntranceStatus;
  followUps?: AdmissionFollowUp[];
  convertedStudentId?: string | null;
  convertedAt?: string | null;
};

export type AdmissionPage = {
  items: AdmissionEnquiry[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};
