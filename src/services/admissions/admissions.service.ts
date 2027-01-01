import {
  DEMO_BRANCHES,
  ENQUIRY_STATUSES,
  ENTRANCE_STATUSES,
} from "@/schemas/admissions/admission.schema";
import {
  DEV_ORGANIZATION_ID,
  isDevAuthEnabled,
} from "@/services/dev/dev-auth.store";
import type {
  AdmissionBranch,
  AdmissionEnquiry,
  AdmissionFollowUp,
  AdmissionInput,
  AdmissionPage,
  EnquiryStatus,
  EnquiryType,
  EntranceStatus,
  FollowUpInput,
} from "@/types/admissions/admission.types";

export type AdmissionServiceErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "CONFLICT"
  | "UNAVAILABLE";

export type AdmissionServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: AdmissionServiceErrorCode; message: string };

export type AdmissionScope = {
  organizationId: string;
  allowedBranches: readonly AdmissionBranch[];
};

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

export type { AdmissionPage };

const UNAVAILABLE_MESSAGE =
  "Admissions service is not connected yet. Demo storage is disabled in production.";

// STATIC IN-MEMORY STORE (demo only, no seeded records).
const g = globalThis as unknown as {
  __admissions?: AdmissionEnquiry[];
  __admissionSeq?: number;
};
const store: AdmissionEnquiry[] = (g.__admissions ??= []);

function normalizeOrgId(
  organizationId: string | null | undefined,
): string | null {
  if (typeof organizationId !== "string") return null;
  const trimmed = organizationId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function validateScope(
  scope: AdmissionScope | null | undefined,
): AdmissionServiceResult<{
  organizationId: string;
  allowedBranches: AdmissionBranch[];
}> {
  if (!isDevAuthEnabled()) {
    return { ok: false, code: "UNAVAILABLE", message: UNAVAILABLE_MESSAGE };
  }

  const organizationId = normalizeOrgId(scope?.organizationId);
  if (!organizationId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }

  const allowedBranches = Array.from(
    new Set(
      (scope?.allowedBranches ?? []).filter(
        (branch): branch is AdmissionBranch => DEMO_BRANCHES.includes(branch),
      ),
    ),
  );
  if (allowedBranches.length === 0) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "No authorized branches are assigned to your account.",
    };
  }

  return { ok: true, data: { organizationId, allowedBranches } };
}

function enquiryBelongsToOrg(
  enquiry: AdmissionEnquiry,
  organizationId: string,
): boolean {
  const enquiryOrgId = normalizeOrgId(enquiry.organizationId);
  if (enquiryOrgId) return enquiryOrgId === organizationId;
  // Legacy untagged demo records are visible only to DEV_ORGANIZATION_ID in development.
  return isDevAuthEnabled() && organizationId === DEV_ORGANIZATION_ID;
}

function isBranchAllowed(
  enquiry: AdmissionEnquiry,
  allowedBranches: readonly AdmissionBranch[],
): boolean {
  return allowedBranches.includes(enquiry.branch);
}

function resolveStatus(status?: EnquiryStatus): EnquiryStatus {
  return status && ENQUIRY_STATUSES.includes(status) ? status : "New";
}

function resolveEntranceStatus(status?: EntranceStatus): EntranceStatus {
  return status && ENTRANCE_STATUSES.includes(status)
    ? status
    : "Not required";
}

function ensureNormalized() {
  if (!isDevAuthEnabled()) return;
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
  scope: AdmissionScope,
): Promise<AdmissionServiceResult<AdmissionPage>> {
  const valid = validateScope(scope);
  if (!valid.ok) return valid;

  if (query.branch && !valid.data.allowedBranches.includes(query.branch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to view enquiries for this branch.",
    };
  }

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
    if (!enquiryBelongsToOrg(item, valid.data.organizationId)) return false;
    if (!isBranchAllowed(item, valid.data.allowedBranches)) return false;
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
    ok: true,
    data: {
      items: filtered.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    },
  };
}

export async function getAdmissionById(
  id: string,
  scope: AdmissionScope,
): Promise<AdmissionServiceResult<AdmissionEnquiry>> {
  const valid = validateScope(scope);
  if (!valid.ok) return valid;

  ensureNormalized();
  const found = store.find(
    (item) =>
      item.id === id &&
      enquiryBelongsToOrg(item, valid.data.organizationId) &&
      isBranchAllowed(item, valid.data.allowedBranches),
  );
  if (!found) {
    return { ok: false, code: "NOT_FOUND", message: "Enquiry not found." };
  }
  return { ok: true, data: found };
}

export async function createAdmission(
  input: AdmissionInput,
  scope: AdmissionScope,
): Promise<AdmissionServiceResult<AdmissionEnquiry>> {
  const valid = validateScope(scope);
  if (!valid.ok) return valid;

  if (!valid.data.allowedBranches.includes(input.branch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to create enquiries in this branch.",
    };
  }

  ensureNormalized();
  const enquiry: AdmissionEnquiry = {
    ...input,
    id: crypto.randomUUID(),
    enquiryNo: nextEnquiryNo(),
    organizationId: valid.data.organizationId,
    createdAt: new Date().toISOString(),
    status: "New",
    entranceStatus: "Not required",
    followUps: [],
  };
  store.unshift(enquiry);
  return { ok: true, data: enquiry };
}

export async function updateAdmission(
  id: string,
  input: AdmissionInput,
  scope: AdmissionScope,
): Promise<AdmissionServiceResult<AdmissionEnquiry>> {
  const valid = validateScope(scope);
  if (!valid.ok) return valid;

  ensureNormalized();
  const index = store.findIndex(
    (item) =>
      item.id === id &&
      enquiryBelongsToOrg(item, valid.data.organizationId) &&
      isBranchAllowed(item, valid.data.allowedBranches),
  );
  if (index === -1) {
    return { ok: false, code: "NOT_FOUND", message: "Enquiry not found." };
  }
  if (!valid.data.allowedBranches.includes(input.branch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to move enquiries to this branch.",
    };
  }

  const current = store[index];
  store[index] = {
    ...current,
    ...input,
    // Always preserve tenant identity, status, entrance status, follow-up history, and conversion state on edit.
    organizationId: normalizeOrgId(current.organizationId) ?? valid.data.organizationId,
    status: resolveStatus(current.status),
    entranceStatus: resolveEntranceStatus(current.entranceStatus),
    followUps: current.followUps ?? [],
    convertedStudentId: current.convertedStudentId ?? null,
    convertedAt: current.convertedAt ?? null,
  };
  return { ok: true, data: store[index] };
}

export async function addAdmissionFollowUp(
  id: string,
  input: FollowUpInput,
  scope: AdmissionScope,
): Promise<AdmissionServiceResult<AdmissionEnquiry>> {
  const valid = validateScope(scope);
  if (!valid.ok) return valid;

  ensureNormalized();
  const index = store.findIndex(
    (item) =>
      item.id === id &&
      enquiryBelongsToOrg(item, valid.data.organizationId) &&
      isBranchAllowed(item, valid.data.allowedBranches),
  );
  if (index === -1) {
    return { ok: false, code: "NOT_FOUND", message: "Enquiry not found." };
  }
  const reminderDate = input.nextReminderDate?.trim() || null;
  if (input.status === "Not interested" && reminderDate) {
    return {
      ok: false,
      code: "VALIDATION",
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
  return { ok: true, data: store[index] };
}

export async function updateAdmissionEntranceStatus(
  id: string,
  entranceStatus: EntranceStatus,
  scope: AdmissionScope,
): Promise<AdmissionServiceResult<AdmissionEnquiry>> {
  const valid = validateScope(scope);
  if (!valid.ok) return valid;

  ensureNormalized();
  const index = store.findIndex(
    (item) =>
      item.id === id &&
      enquiryBelongsToOrg(item, valid.data.organizationId) &&
      isBranchAllowed(item, valid.data.allowedBranches),
  );
  if (index === -1) {
    return { ok: false, code: "NOT_FOUND", message: "Enquiry not found." };
  }
  store[index] = {
    ...store[index],
    entranceStatus,
  };
  return { ok: true, data: store[index] };
}

export async function markAdmissionConverted(
  id: string,
  studentId: string,
  scope: AdmissionScope,
): Promise<AdmissionServiceResult<AdmissionEnquiry>> {
  const valid = validateScope(scope);
  if (!valid.ok) return valid;

  ensureNormalized();
  const index = store.findIndex(
    (item) =>
      item.id === id &&
      enquiryBelongsToOrg(item, valid.data.organizationId) &&
      isBranchAllowed(item, valid.data.allowedBranches),
  );
  if (index === -1) {
    return { ok: false, code: "NOT_FOUND", message: "Enquiry not found." };
  }
  const current = store[index];
  if (current.convertedStudentId) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "This enquiry has already been converted to a student.",
    };
  }
  store[index] = {
    ...current,
    convertedStudentId: studentId,
    convertedAt: new Date().toISOString(),
  };
  return { ok: true, data: store[index] };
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

export async function getAdmissionDashboardMetrics(
  scope: AdmissionScope,
): Promise<AdmissionServiceResult<AdmissionDashboardMetrics>> {
  const valid = validateScope(scope);
  if (!valid.ok) return valid;

  ensureNormalized();

  let openEnquiries = 0;
  let total = 0;
  let contacted = 0;
  let interactionDone = 0;
  let confirmed = 0;
  let converted = 0;

  for (const item of store) {
    if (!enquiryBelongsToOrg(item, valid.data.organizationId)) continue;
    if (!isBranchAllowed(item, valid.data.allowedBranches)) continue;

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
    ok: true,
    data: {
      openEnquiries,
      funnel: [
        { stage: "Total enquiries", count: total },
        { stage: "Contacted", count: contacted },
        { stage: "Interaction done", count: interactionDone },
        { stage: "Confirmed", count: confirmed },
        { stage: "Converted", count: converted },
      ],
    },
  };
}
