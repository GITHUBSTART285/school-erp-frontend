import type {
  AdmissionBranch,
  AdmissionInput,
  Counselor,
  EnquiryType,
  LeadSource,
} from "@/features/admissions/schemas/admission.schema";

export type {
  AdmissionBranch,
  AdmissionInput,
  Counselor,
  EnquiryType,
  LeadSource,
};

export type AdmissionEnquiry = AdmissionInput & {
  id: string;
  enquiryNo: string;
  createdAt: string;
};
