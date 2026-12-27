import {
  ENQUIRY_STATUSES,
  ENTRANCE_STATUSES,
} from "@/features/admissions/schemas/admission.schema";
import type {
  AdmissionBranch,
  AdmissionEnquiry,
  AdmissionFollowUp,
  AdmissionInput,
  EnquiryStatus,
  EnquiryType,
  EntranceStatus,
  FollowUpInput,
} from "@/features/admissions/types/admission.types";

export type AdmissionQuery = {
  q?: string;
  branch?: AdmissionBranch;
  enquiryType?: EnquiryType;
  targetClass?: string;
  status?: EnquiryStatus;
  entranceStatus?: EntranceStatus;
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

function resolveStatus(status?: EnquiryStatus): EnquiryStatus {
  return status && ENQUIRY_STATUSES.includes(status) ? status : "New";
}

function resolveEntranceStatus(status?: EntranceStatus): EntranceStatus {
  return status && ENTRANCE_STATUSES.includes(status)
    ? status
    : "Not required";
}

function ensureNormalized() {
  for (let i = 0; i < store.length; i += 1) {
    const current = store[i];
    const needsStatus = !current.status || !ENQUIRY_STATUSES.includes(current.status);
    const needsEntrance =
      !current.entranceStatus ||
      !ENTRANCE_STATUSES.includes(current.entranceStatus);
    const needsFollowUps = !Array.isArray(current.followUps);
    if (needsStatus || needsEntrance || needsFollowUps) {
      store[i] = {
        ...current,
        status: resolveStatus(current.status),
        entranceStatus: resolveEntranceStatus(current.entranceStatus),
        followUps: Array.isArray(current.followUps) ? current.followUps : [],
      };
    }
  }
}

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
  ensureNormalized();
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
    if (query.status && resolveStatus(item.status) !== query.status) {
      return false;
    }
    if (
      query.entranceStatus &&
      resolveEntranceStatus(item.entranceStatus) !== query.entranceStatus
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
  ensureNormalized();
  return store.find((item) => item.id === id) ?? null;
}

export async function createAdmission(
  input: AdmissionInput,
): Promise<AdmissionEnquiry> {
  ensureNormalized();
  const enquiry: AdmissionEnquiry = {
    ...input,
    id: crypto.randomUUID(),
    enquiryNo: nextEnquiryNo(),
    createdAt: new Date().toISOString(),
    status: "New",
    entranceStatus: "Not required",
    followUps: [],
  };
  store.unshift(enquiry);
  return enquiry;
}

export async function updateAdmission(
  id: string,
  input: AdmissionInput,
): Promise<AdmissionEnquiry | null> {
  ensureNormalized();
  const index = store.findIndex((item) => item.id === id);
  if (index === -1) return null;
  const current = store[index];
  store[index] = {
    ...current,
    ...input,
    // Always preserve status, entrance status, follow-up history, and conversion state on edit.
    status: resolveStatus(current.status),
    entranceStatus: resolveEntranceStatus(current.entranceStatus),
    followUps: current.followUps ?? [],
    convertedStudentId: current.convertedStudentId ?? null,
    convertedAt: current.convertedAt ?? null,
  };
  return store[index];
}

export type AddFollowUpResult =
  | { ok: true; enquiry: AdmissionEnquiry }
  | { ok: false; message: string };

export async function addAdmissionFollowUp(
  id: string,
  input: FollowUpInput,
): Promise<AddFollowUpResult> {
  ensureNormalized();
  const index = store.findIndex((item) => item.id === id);
  if (index === -1) {
    return { ok: false, message: "Enquiry not found." };
  }
  const reminderDate = input.nextReminderDate?.trim() || null;
  if (input.status === "Not interested" && reminderDate) {
    return {
      ok: false,
      message: "Reminders are not allowed for Not interested enquiries.",
    };
  }

  const followUp: AdmissionFollowUp = {
    id: crypto.randomUUID(),
    note: input.note,
    status: input.status,
    nextReminderDate: input.status === "Not interested" ? null : reminderDate,
    createdAt: new Date().toISOString(),
  };

  const current = store[index];
  store[index] = {
    ...current,
    status: input.status,
    entranceStatus: resolveEntranceStatus(current.entranceStatus),
    // Store newest first; follow-ups cannot be edited or deleted.
    followUps: [followUp, ...(current.followUps ?? [])],
  };
  return { ok: true, enquiry: store[index] };
}

export type UpdateEntranceStatusResult =
  | { ok: true; enquiry: AdmissionEnquiry }
  | { ok: false; message: string };

export async function updateAdmissionEntranceStatus(
  id: string,
  entranceStatus: EntranceStatus,
): Promise<UpdateEntranceStatusResult> {
  ensureNormalized();
  const index = store.findIndex((item) => item.id === id);
  if (index === -1) {
    return { ok: false, message: "Enquiry not found." };
  }
  store[index] = {
    ...store[index],
    entranceStatus,
  };
  return { ok: true, enquiry: store[index] };
}

export type MarkConvertedResult =
  | { ok: true; enquiry: AdmissionEnquiry }
  | { ok: false; message: string };

export async function markAdmissionConverted(
  id: string,
  studentId: string,
): Promise<MarkConvertedResult> {
  ensureNormalized();
  const index = store.findIndex((item) => item.id === id);
  if (index === -1) {
    return { ok: false, message: "Enquiry not found." };
  }
  const current = store[index];
  if (current.convertedStudentId) {
    return {
      ok: false,
      message: "This enquiry has already been converted to a student.",
    };
  }
  store[index] = {
    ...current,
    convertedStudentId: studentId,
    convertedAt: new Date().toISOString(),
  };
  return { ok: true, enquiry: store[index] };
}

const STAGE_LEVEL: Record<EnquiryStatus, number> = {
  New: 0,
  Contacted: 1,
  "Interaction scheduled": 1,
  "Interaction done": 2,
  Confirmed: 3,
  "Not interested": 0,
};

export type AdmissionDashboardMetrics = {
  openEnquiries: number;
  funnel: { stage: string; count: number }[];
};

export async function getAdmissionDashboardMetrics(): Promise<AdmissionDashboardMetrics> {
  ensureNormalized();

  let openEnquiries = 0;
  let total = 0;
  let contacted = 0;
  let interactionDone = 0;
  let confirmed = 0;
  let converted = 0;

  for (const item of store) {
    total += 1;
    const status = resolveStatus(item.status);
    const isConverted = Boolean(item.convertedStudentId);

    if (!isConverted && status !== "Not interested") {
      openEnquiries += 1;
    }

    let maxStage = STAGE_LEVEL[status];
    for (const followUp of item.followUps ?? []) {
      const level = STAGE_LEVEL[resolveStatus(followUp.status)];
      if (level > maxStage) maxStage = level;
    }
    if (isConverted) maxStage = 4;

    if (maxStage >= 1) contacted += 1;
    if (maxStage >= 2) interactionDone += 1;
    if (maxStage >= 3) confirmed += 1;
    if (maxStage >= 4) converted += 1;
  }

  return {
    openEnquiries,
    funnel: [
      { stage: "Total enquiries", count: total },
      { stage: "Contacted", count: contacted },
      { stage: "Interaction done", count: interactionDone },
      { stage: "Confirmed", count: confirmed },
      { stage: "Converted", count: converted },
    ],
  };
}
