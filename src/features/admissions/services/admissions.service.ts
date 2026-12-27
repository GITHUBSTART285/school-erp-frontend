import type {
  AdmissionBranch,
  AdmissionEnquiry,
  AdmissionInput,
  EnquiryType,
} from "@/features/admissions/types/admission.types";

export type AdmissionQuery = {
  q?: string;
  branch?: AdmissionBranch;
  enquiryType?: EnquiryType;
  targetClass?: string;
  page?: number;
  pageSize?: number;
};

export type AdmissionPage = {
  items: AdmissionEnquiry[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

// STATIC IN-MEMORY STORE (demo only, no seeded records).
const g = globalThis as unknown as {
  __admissions?: AdmissionEnquiry[];
  __admissionSeq?: number;
};
const store: AdmissionEnquiry[] = (g.__admissions ??= []);

function nextEnquiryNo(): string {
  const used = new Set(store.map((item) => item.enquiryNo));
  let seq = (g.__admissionSeq ?? 1000) + 1;
  while (used.has(`ENQ-${seq}`)) {
    seq += 1;
  }
  g.__admissionSeq = seq;
  return `ENQ-${seq}`;
}

export async function queryAdmissions(
  query: AdmissionQuery,
): Promise<AdmissionPage> {
  const rawPage = query.page ?? 1;
  const requestedPage = Number.isFinite(rawPage)
    ? Math.max(1, Math.floor(rawPage))
    : 1;
  const rawPageSize = query.pageSize ?? 10;
  const pageSize = Number.isFinite(rawPageSize)
    ? Math.max(1, Math.floor(rawPageSize))
    : 10;
  const q = query.q?.trim().toLowerCase();

  const filtered = store.filter((item) => {
    if (query.branch && item.branch !== query.branch) return false;
    if (query.enquiryType && item.enquiryType !== query.enquiryType) {
      return false;
    }
    if (
      query.targetClass &&
      query.targetClass !== "all" &&
      item.targetClass !== query.targetClass
    ) {
      return false;
    }
    if (!q) return true;
    const fields = [
      item.enquiryNo,
      item.childName,
      item.parentName,
      item.phone,
      item.assignedCounselor,
    ];
    return fields.some((value) => value.toLowerCase().includes(q));
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}

export async function getAdmissionById(
  id: string,
): Promise<AdmissionEnquiry | null> {
  return store.find((item) => item.id === id) ?? null;
}

export async function createAdmission(
  input: AdmissionInput,
): Promise<AdmissionEnquiry> {
  const enquiry: AdmissionEnquiry = {
    ...input,
    id: crypto.randomUUID(),
    enquiryNo: nextEnquiryNo(),
    createdAt: new Date().toISOString(),
  };
  store.unshift(enquiry);
  return enquiry;
}

export async function updateAdmission(
  id: string,
  input: AdmissionInput,
): Promise<AdmissionEnquiry | null> {
  const index = store.findIndex((item) => item.id === id);
  if (index === -1) return null;
  store[index] = {
    ...store[index],
    ...input,
  };
  return store[index];
}
