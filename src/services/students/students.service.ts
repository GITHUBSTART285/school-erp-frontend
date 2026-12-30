import {
  DEV_ORGANIZATION_ID,
  deactivateDevStudentAccount,
  getActiveStudentAccountLinks,
  isDevAuthEnabled,
  syncDevStudentAccountBranch,
} from "@/services/dev/dev-auth.store";
import type {
  BranchTransferRecord,
  Student,
  StudentBranch,
  StudentDocument,
  StudentInput,
} from "@/types/students/student.types";
import {
  CLASS_NAMES,
  DEMO_BRANCHES,
  SECTIONS,
  STUDENT_CATEGORIES,
  studentSchema,
  type PromoteStudentsInput,
  type StudentCategory,
  type StudentDocumentMeta,
  type TransferBranchInput,
  type WithdrawStudentInput,
} from "@/schemas/students/student.schema";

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

// STATIC STORE. Backend aane par in functions mein api-client use hoga,
// pages aur actions ko badalna nahi padega.
const g = globalThis as unknown as {
  __students?: Student[];
  __studentSeq?: number;
  __rollSeqs?: Record<string, number>;
};
const store: Student[] = (g.__students ??= []);
const rollSeqs: Record<string, number> = (g.__rollSeqs ??= {});

type LegacyStudent = Partial<Student> & {
  guardian?: string;
  phone?: string;
};

function resolveBranch(branch?: StudentBranch): StudentBranch {
  return branch && DEMO_BRANCHES.includes(branch) ? branch : DEMO_BRANCHES[0];
}

function rollKey(branch: StudentBranch, className: string, section: string): string {
  return `${branch}::${className}::${section}`;
}

function isValidRollNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function nextRollNumber(
  branch: StudentBranch,
  className: string,
  section: string,
): number {
  const key = rollKey(branch, className, section);
  let highest = rollSeqs[key] ?? 0;
  for (const s of store) {
    if (
      resolveBranch(s.branch) === branch &&
      s.className === className &&
      s.section === section &&
      isValidRollNumber(s.rollNumber)
    ) {
      if (s.rollNumber > highest) highest = s.rollNumber;
    }
  }
  const next = highest + 1;
  rollSeqs[key] = next;
  return next;
}

function parseAdmissionOrder(admissionNo: string): number {
  const match = /^ADM-(\d+)$/.exec(admissionNo);
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

function compareAdmissionNo(a: string, b: string): number {
  const numA = parseAdmissionOrder(a);
  const numB = parseAdmissionOrder(b);
  if (numA !== numB) return numA - numB;
  return a.localeCompare(b);
}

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

const UNAVAILABLE_MESSAGE =
  "Student service is not connected yet. Demo storage is disabled in production.";

function normalizeOrgId(
  organizationId: string | null | undefined,
): string | null {
  if (typeof organizationId !== "string") return null;
  const trimmed = organizationId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function validateScope(
  scope: StudentScope | null | undefined,
): StudentServiceResult<{
  organizationId: string;
  allowedBranches: StudentBranch[];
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
      (scope?.allowedBranches ?? []).filter((branch): branch is StudentBranch =>
        DEMO_BRANCHES.includes(branch),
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

function studentBelongsToOrg(
  student: Student,
  organizationId: string,
): boolean {
  const studentOrgId = normalizeOrgId(student.organizationId);
  if (studentOrgId) return studentOrgId === organizationId;
  // Legacy untagged demo records are visible only to DEV_ORGANIZATION_ID in development.
  return isDevAuthEnabled() && organizationId === DEV_ORGANIZATION_ID;
}

function isBranchAllowed(
  student: Student,
  allowedBranches: readonly StudentBranch[],
): boolean {
  return allowedBranches.includes(resolveBranch(student.branch));
}

function ensureNormalized() {
  if (!isDevAuthEnabled()) return;
  const missingRollIndexes: number[] = [];

  for (let i = 0; i < store.length; i += 1) {
    const raw = store[i] as LegacyStudent;
    const branch = resolveBranch(raw.branch);
    const transferHistory = Array.isArray(raw.transferHistory)
      ? raw.transferHistory
      : [];
    if (Array.isArray(raw.guardians) && raw.guardians.length > 0) {
      const needsId = raw.guardians.some((item) => !item.id);
      const needsDocs = !Array.isArray(raw.documents);
      const needsBranch = !raw.branch;
      const needsTransfers = !Array.isArray(raw.transferHistory);
      if (needsId || needsDocs || needsBranch || needsTransfers) {
        store[i] = {
          ...store[i],
          branch,
          guardians: raw.guardians.map((item) => ({
            id: item.id || crypto.randomUUID(),
            name: item.name,
            phone: item.phone,
          })),
          documents: Array.isArray(raw.documents) ? raw.documents : [],
          transferHistory,
        };
      }
    } else {
      const legacyName = typeof raw.guardian === "string" ? raw.guardian : "";
      const legacyPhone = typeof raw.phone === "string" ? raw.phone : "";
      const { guardian: _legacyGuardian, phone: _legacyPhone, ...rest } = raw;
      void _legacyGuardian;
      void _legacyPhone;
      store[i] = {
        ...(rest as Student),
        branch,
        guardians: [
          {
            id: crypto.randomUUID(),
            name: legacyName,
            phone: legacyPhone,
          },
        ],
        documents: Array.isArray(raw.documents) ? raw.documents : [],
        transferHistory,
      };
    }

    const current = store[i];
    if (isValidRollNumber(current.rollNumber)) {
      const key = rollKey(resolveBranch(current.branch), current.className, current.section);
      rollSeqs[key] = Math.max(rollSeqs[key] ?? 0, current.rollNumber);
    } else {
      missingRollIndexes.push(i);
    }
  }

  if (missingRollIndexes.length > 0) {
    missingRollIndexes.sort((idxA, idxB) =>
      compareAdmissionNo(store[idxA].admissionNo, store[idxB].admissionNo),
    );
    for (const idx of missingRollIndexes) {
      const student = store[idx];
      store[idx] = {
        ...student,
        rollNumber: nextRollNumber(
          resolveBranch(student.branch),
          student.className,
          student.section,
        ),
      };
    }
  }
}

function nextAdmissionNo() {
  const used = new Set(store.map((s) => s.admissionNo));
  let seq = (g.__studentSeq ?? 1000) + 1;
  while (used.has(`ADM-${seq}`)) {
    seq += 1;
  }
  g.__studentSeq = seq;
  return `ADM-${seq}`;
}

export async function queryStudents(
  query: StudentQuery,
  scope: StudentScope,
): Promise<StudentServiceResult<StudentPage>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  if (query.branch && !checked.data.allowedBranches.includes(query.branch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to view students in the selected branch.",
    };
  }

  ensureNormalized();
  const rawPage = query.page ?? 1;
  const requestedPage = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
  const rawPageSize = query.pageSize ?? 10;
  const pageSize = Number.isFinite(rawPageSize) ? Math.max(1, Math.floor(rawPageSize)) : 10;
  const q = query.q?.trim().toLowerCase();

  const filtered = store.filter((s) => {
    if (s.deletedAt) return false;
    if (!studentBelongsToOrg(s, checked.data.organizationId)) return false;
    if (!isBranchAllowed(s, checked.data.allowedBranches)) return false;
    if (query.branch && resolveBranch(s.branch) !== query.branch) return false;
    if (query.className && query.className !== "all" && s.className !== query.className) return false;
    if (!q) return true;
    const fields = [
      s.name,
      s.admissionNo,
      ...s.guardians.flatMap((guardian) => [guardian.name, guardian.phone]),
    ];
    return fields.some((v) => v.toLowerCase().includes(q));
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

export async function getStudentById(
  id: string,
  scope: StudentScope,
): Promise<StudentServiceResult<Student>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  ensureNormalized();
  const found = store.find((s) => s.id === id && !s.deletedAt);
  if (!found || !studentBelongsToOrg(found, checked.data.organizationId)) {
    return { ok: false, code: "NOT_FOUND", message: "Student not found." };
  }
  if (!isBranchAllowed(found, checked.data.allowedBranches)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to access students in this branch.",
    };
  }
  return { ok: true, data: found };
}

function syncSharedGuardians(
  guardians: Student["guardians"],
  sourceStudentId: string,
  scope: { organizationId: string; allowedBranches: readonly StudentBranch[] },
) {
  const byId = new Map(guardians.map((g) => [g.id, g]));
  for (let i = 0; i < store.length; i += 1) {
    const other = store[i];
    if (other.id === sourceStudentId || other.deletedAt) continue;
    if (!studentBelongsToOrg(other, scope.organizationId)) continue;
    if (!isBranchAllowed(other, scope.allowedBranches)) continue;
    let changed = false;
    const nextGuardians = other.guardians.map((item) => {
      const updated = byId.get(item.id);
      if (!updated) return item;
      if (item.name === updated.name && item.phone === updated.phone) {
        return item;
      }
      changed = true;
      return { ...item, name: updated.name, phone: updated.phone };
    });
    if (changed) {
      store[i] = { ...other, guardians: nextGuardians };
    }
  }
}

export async function createStudent(
  input: StudentInput,
  scope: StudentScope,
): Promise<StudentServiceResult<Student>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  if (!checked.data.allowedBranches.includes(input.branch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to add students in this branch.",
    };
  }

  ensureNormalized();
  const branch = input.branch;
  const student: Student = {
    ...input,
    organizationId: checked.data.organizationId,
    branch,
    id: crypto.randomUUID(),
    admissionNo: nextAdmissionNo(),
    rollNumber: nextRollNumber(branch, input.className, input.section),
    documents: [],
    transferHistory: [],
  };
  store.unshift(student);
  syncSharedGuardians(student.guardians, student.id, checked.data);
  return { ok: true, data: student };
}

export async function updateStudent(
  id: string,
  input: StudentInput,
  scope: StudentScope,
): Promise<StudentServiceResult<Student>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  ensureNormalized();
  const i = store.findIndex((s) => s.id === id && !s.deletedAt);
  if (i === -1 || !studentBelongsToOrg(store[i], checked.data.organizationId)) {
    return { ok: false, code: "NOT_FOUND", message: "Student not found." };
  }
  const current = store[i];
  const branch = resolveBranch(current.branch);
  if (!checked.data.allowedBranches.includes(branch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to manage students in this branch.",
    };
  }
  if (current.withdrawnAt) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Withdrawn students cannot be edited.",
    };
  }
  const classChanged =
    current.className !== input.className || current.section !== input.section;
  store[i] = {
    ...current,
    ...input,
    organizationId: normalizeOrgId(current.organizationId) ?? checked.data.organizationId,
    branch,
    rollNumber: classChanged
      ? nextRollNumber(branch, input.className, input.section)
      : current.rollNumber,
    documents: current.documents ?? [],
    transferHistory: current.transferHistory ?? [],
  };
  syncSharedGuardians(store[i].guardians, store[i].id, checked.data);
  return { ok: true, data: store[i] };
}

export type ArchiveStudentResult =
  | { ok: true; data: { id: string }; deactivatedAccountId?: string | null }
  | { ok: false; code: StudentServiceErrorCode; message: string };

export async function deleteStudent(
  id: string,
  scope: StudentScope,
): Promise<ArchiveStudentResult> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  ensureNormalized();
  const i = store.findIndex((s) => s.id === id && !s.deletedAt);
  if (i === -1 || !studentBelongsToOrg(store[i], checked.data.organizationId)) {
    return { ok: false, code: "NOT_FOUND", message: "Student not found." };
  }
  const current = store[i];
  if (!isBranchAllowed(current, checked.data.allowedBranches)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to archive students in this branch.",
    };
  }
  if (!current.withdrawnAt) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Only withdrawn students can be archived. Withdraw the student first.",
    };
  }

  // Preflight active linked STUDENT accounts before setting deletedAt.
  const linksRes = getActiveStudentAccountLinks(
    current.id,
    checked.data.organizationId,
  );
  if (!linksRes.ok) {
    return { ok: false, code: linksRes.code, message: linksRes.message };
  }
  if (linksRes.links.length > 1) {
    return {
      ok: false,
      code: "CONFLICT",
      message:
        "Multiple active student accounts are linked to this student. Resolve duplicates before archiving.",
    };
  }

  const previousStudent = store[i];
  store[i] = { ...current, deletedAt: new Date().toISOString() };

  // Deactivate any linked active STUDENT login synchronously (no await between writes).
  const deactivateRes = deactivateDevStudentAccount(
    current.id,
    checked.data.organizationId,
  );
  if (!deactivateRes.ok) {
    store[i] = previousStudent;
    return {
      ok: false,
      code: deactivateRes.code,
      message: deactivateRes.message,
    };
  }

  return {
    ok: true,
    data: { id },
    deactivatedAccountId: deactivateRes.deactivatedUserId,
  };
}

export async function queryArchivedStudents(
  scope: StudentScope,
): Promise<StudentServiceResult<Student[]>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  ensureNormalized();
  const items = store
    .filter(
      (s) =>
        Boolean(s.deletedAt) &&
        studentBelongsToOrg(s, checked.data.organizationId) &&
        isBranchAllowed(s, checked.data.allowedBranches),
    )
    .sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));

  return { ok: true, data: items };
}

export async function restoreStudent(
  id: string,
  scope: StudentScope,
): Promise<StudentServiceResult<Student>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  ensureNormalized();
  const i = store.findIndex((s) => s.id === id);
  if (i === -1 || !studentBelongsToOrg(store[i], checked.data.organizationId)) {
    return { ok: false, code: "NOT_FOUND", message: "Student not found." };
  }
  const current = store[i];
  if (!isBranchAllowed(current, checked.data.allowedBranches)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to restore students in this branch.",
    };
  }
  if (!current.deletedAt) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Student is not archived.",
    };
  }

  // Clear only the archive marker; preserve withdrawn status and all historical data.
  // Intentionally do NOT reactivate any linked STUDENT login account.
  store[i] = { ...current, deletedAt: null };
  return { ok: true, data: store[i] };
}

export async function addStudentDocument(
  studentId: string,
  meta: StudentDocumentMeta,
  scope: StudentScope,
): Promise<StudentServiceResult<StudentDocument>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  ensureNormalized();
  const i = store.findIndex((s) => s.id === studentId && !s.deletedAt);
  if (i === -1 || !studentBelongsToOrg(store[i], checked.data.organizationId)) {
    return { ok: false, code: "NOT_FOUND", message: "Student not found." };
  }
  if (!isBranchAllowed(store[i], checked.data.allowedBranches)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to manage documents in this branch.",
    };
  }
  if (store[i].withdrawnAt) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Documents cannot be added for a withdrawn student.",
    };
  }
  const normalizedName = meta.name.trim().toLowerCase();
  const normalizedFileName = meta.fileName.trim().toLowerCase();
  const existingDocs = store[i].documents ?? [];
  const hasDuplicate = existingDocs.some(
    (existing) =>
      existing.name.trim().toLowerCase() === normalizedName &&
      existing.fileName.trim().toLowerCase() === normalizedFileName,
  );
  if (hasDuplicate) {
    return {
      ok: false,
      code: "CONFLICT",
      message:
        "A document with this name and file name already exists for this student.",
    };
  }
  const doc: StudentDocument = {
    ...meta,
    id: crypto.randomUUID(),
    uploadedAt: new Date().toISOString(),
  };
  store[i] = {
    ...store[i],
    documents: [...existingDocs, doc],
  };
  return { ok: true, data: doc };
}

export async function removeStudentDocument(
  studentId: string,
  documentId: string,
  scope: StudentScope,
): Promise<StudentServiceResult<{ id: string }>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  ensureNormalized();
  const i = store.findIndex((s) => s.id === studentId && !s.deletedAt);
  if (i === -1 || !studentBelongsToOrg(store[i], checked.data.organizationId)) {
    return { ok: false, code: "NOT_FOUND", message: "Student not found." };
  }
  if (!isBranchAllowed(store[i], checked.data.allowedBranches)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to manage documents in this branch.",
    };
  }
  if (store[i].withdrawnAt) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Documents cannot be removed for a withdrawn student.",
    };
  }
  const docs = store[i].documents ?? [];
  const nextDocs = docs.filter((doc) => doc.id !== documentId);
  if (nextDocs.length === docs.length) {
    return { ok: false, code: "NOT_FOUND", message: "Document not found." };
  }
  store[i] = {
    ...store[i],
    documents: nextDocs,
  };
  return { ok: true, data: { id: documentId } };
}

export async function getActiveStudentsByClassSection(
  className: string,
  section: string,
  branch: StudentBranch,
  scope: StudentScope,
): Promise<StudentServiceResult<Student[]>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;
  if (!checked.data.allowedBranches.includes(branch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to view students in this branch.",
    };
  }

  ensureNormalized();
  const items = store
    .filter(
      (s) =>
        !s.deletedAt &&
        !s.withdrawnAt &&
        s.status === "active" &&
        studentBelongsToOrg(s, checked.data.organizationId) &&
        resolveBranch(s.branch) === branch &&
        s.className === className &&
        s.section === section,
    )
    .sort((a, b) => a.rollNumber - b.rollNumber);
  return { ok: true, data: items };
}

export type PromoteStudentsResult =
  | { ok: true; count: number }
  | { ok: false; code: StudentServiceErrorCode; message: string };

export async function promoteStudents(
  input: PromoteStudentsInput,
  scope: StudentScope,
): Promise<PromoteStudentsResult> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;
  if (!checked.data.allowedBranches.includes(input.branch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to promote students in this branch.",
    };
  }

  ensureNormalized();

  const sourceLabel = `${input.branch} · ${input.sourceClassName}-${input.sourceSection}`;
  const candidates: Student[] = [];

  for (const id of input.studentIds) {
    const found = store.find((s) => s.id === id);
    if (!found || !studentBelongsToOrg(found, checked.data.organizationId)) {
      return {
        ok: false,
        code: "NOT_FOUND",
        message: "One or more selected students were not found.",
      };
    }
    if (!isBranchAllowed(found, checked.data.allowedBranches)) {
      return {
        ok: false,
        code: "FORBIDDEN",
        message: "You are not authorized to promote one or more selected students.",
      };
    }
    if (found.deletedAt) {
      return {
        ok: false,
        code: "VALIDATION",
        message: `${found.name} (${found.admissionNo}) is archived and cannot be promoted.`,
      };
    }
    if (found.withdrawnAt) {
      return {
        ok: false,
        code: "VALIDATION",
        message: `${found.name} (${found.admissionNo}) is withdrawn and cannot be promoted.`,
      };
    }
    if (found.status !== "active") {
      return {
        ok: false,
        code: "VALIDATION",
        message: `${found.name} (${found.admissionNo}) is inactive and cannot be promoted.`,
      };
    }
    if (
      resolveBranch(found.branch) !== input.branch ||
      found.className !== input.sourceClassName ||
      found.section !== input.sourceSection
    ) {
      return {
        ok: false,
        code: "VALIDATION",
        message: `${found.name} (${found.admissionNo}) is no longer in ${sourceLabel}.`,
      };
    }
    candidates.push(found);
  }

  // Promote in order of their old roll numbers, preserving admissionNo, guardians, and documents.
  candidates.sort((a, b) => a.rollNumber - b.rollNumber);

  for (const candidate of candidates) {
    const idx = store.findIndex((s) => s.id === candidate.id);
    if (idx === -1) continue;
    const current = store[idx];
    store[idx] = {
      ...current,
      branch: input.branch,
      className: input.targetClassName,
      section: input.targetSection,
      rollNumber: nextRollNumber(
        input.branch,
        input.targetClassName,
        input.targetSection,
      ),
      guardians: current.guardians,
      documents: current.documents ?? [],
      transferHistory: current.transferHistory ?? [],
    };
  }

  return { ok: true, count: candidates.length };
}

export type TransferStudentBranchResult =
  | { ok: true; student: Student; syncedAccountId?: string | null }
  | { ok: false; code: StudentServiceErrorCode; message: string };

export async function transferStudentBranch(
  id: string,
  input: TransferBranchInput,
  scope: StudentScope,
  approvedBy?: string,
): Promise<TransferStudentBranchResult> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  ensureNormalized();
  const i = store.findIndex((s) => s.id === id);
  if (i === -1 || !studentBelongsToOrg(store[i], checked.data.organizationId)) {
    return { ok: false, code: "NOT_FOUND", message: "Student not found." };
  }
  const current = store[i];
  const fromBranch = resolveBranch(current.branch);
  if (!checked.data.allowedBranches.includes(fromBranch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to transfer students from this branch.",
    };
  }
  if (!checked.data.allowedBranches.includes(input.targetBranch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to transfer students to the target branch.",
    };
  }
  if (current.deletedAt) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Archived students cannot be transferred.",
    };
  }
  if (current.withdrawnAt) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Withdrawn students cannot be transferred.",
    };
  }
  if (current.status !== "active") {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Only active students can be transferred.",
    };
  }
  if (input.targetBranch === fromBranch) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Target branch must be different from the current branch.",
    };
  }

  // Preflight active linked STUDENT accounts before consuming a roll number or mutating student state.
  const linksRes = getActiveStudentAccountLinks(
    current.id,
    checked.data.organizationId,
  );
  if (!linksRes.ok) {
    return { ok: false, code: linksRes.code, message: linksRes.message };
  }
  if (linksRes.links.length > 1) {
    return {
      ok: false,
      code: "CONFLICT",
      message:
        "Multiple active student accounts are linked to this student. Resolve duplicates before transferring.",
    };
  }

  const previousStudent = store[i];
  const newRollNumber = nextRollNumber(
    input.targetBranch,
    current.className,
    current.section,
  );
  const trimmedApprovedBy =
    typeof approvedBy === "string" ? approvedBy.trim() : "";
  const record: BranchTransferRecord = {
    id: crypto.randomUUID(),
    fromBranch,
    toBranch: input.targetBranch,
    transferredAt: input.transferredAt,
    reason: input.reason,
    previousRollNumber: current.rollNumber,
    newRollNumber,
    ...(trimmedApprovedBy ? { approvedBy: trimmedApprovedBy } : {}),
  };

  store[i] = {
    ...current,
    branch: input.targetBranch,
    rollNumber: newRollNumber,
    transferHistory: [...(current.transferHistory ?? []), record],
  };

  // Synchronize linked STUDENT account branch synchronously (no await between writes).
  const syncRes = syncDevStudentAccountBranch(
    current.id,
    input.targetBranch,
    checked.data.organizationId,
  );
  if (!syncRes.ok) {
    store[i] = previousStudent;
    return { ok: false, code: syncRes.code, message: syncRes.message };
  }

  return {
    ok: true,
    student: store[i],
    syncedAccountId: syncRes.updatedUserId,
  };
}

export type WithdrawStudentResult =
  | { ok: true; student: Student }
  | { ok: false; code: StudentServiceErrorCode; message: string };

export async function withdrawStudent(
  id: string,
  input: WithdrawStudentInput,
  scope: StudentScope,
): Promise<WithdrawStudentResult> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  ensureNormalized();
  const i = store.findIndex((s) => s.id === id && !s.deletedAt);
  if (i === -1 || !studentBelongsToOrg(store[i], checked.data.organizationId)) {
    return { ok: false, code: "NOT_FOUND", message: "Student not found." };
  }
  if (!isBranchAllowed(store[i], checked.data.allowedBranches)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to withdraw students in this branch.",
    };
  }
  if (store[i].withdrawnAt) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Student is already withdrawn.",
    };
  }
  store[i] = {
    ...store[i],
    withdrawnAt: input.withdrawnAt,
    withdrawalReason: input.withdrawalReason,
  };
  return { ok: true, student: store[i] };
}

export type GuardianOption = {
  id: string;
  name: string;
  phone: string;
  studentCount: number;
};

export async function searchGuardians(
  query: string | undefined,
  scope: StudentScope,
): Promise<StudentServiceResult<GuardianOption[]>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  ensureNormalized();
  const q = query?.trim().toLowerCase() ?? "";
  const map = new Map<string, GuardianOption>();

  for (const student of store) {
    if (student.deletedAt) continue;
    if (!studentBelongsToOrg(student, checked.data.organizationId)) continue;
    if (!isBranchAllowed(student, checked.data.allowedBranches)) continue;
    const seenOnStudent = new Set<string>();
    for (const guardian of student.guardians) {
      if (seenOnStudent.has(guardian.id)) continue;
      seenOnStudent.add(guardian.id);
      const existing = map.get(guardian.id);
      if (existing) {
        existing.studentCount += 1;
      } else {
        map.set(guardian.id, {
          id: guardian.id,
          name: guardian.name,
          phone: guardian.phone,
          studentCount: 1,
        });
      }
    }
  }

  const options = Array.from(map.values())
    .filter((option) =>
      q
        ? option.name.toLowerCase().includes(q) ||
          option.phone.toLowerCase().includes(q)
        : true,
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  return { ok: true, data: options };
}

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

export async function getParentsList(
  scope: StudentScope,
): Promise<StudentServiceResult<ParentSummary[]>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;

  ensureNormalized();
  const map = new Map<string, ParentSummary>();

  for (const student of store) {
    if (student.deletedAt) continue;
    if (!studentBelongsToOrg(student, checked.data.organizationId)) continue;
    if (!isBranchAllowed(student, checked.data.allowedBranches)) continue;
    const seenOnStudent = new Set<string>();
    for (const guardian of student.guardians) {
      if (seenOnStudent.has(guardian.id)) continue;
      seenOnStudent.add(guardian.id);
      const childEntry = {
        id: student.id,
        name: student.name,
        admissionNo: student.admissionNo,
        className: student.className,
        section: student.section,
        withdrawnAt: student.withdrawnAt,
      };
      const existing = map.get(guardian.id);
      if (existing) {
        existing.children.push(childEntry);
      } else {
        map.set(guardian.id, {
          id: guardian.id,
          name: guardian.name,
          phone: guardian.phone,
          children: [childEntry],
        });
      }
    }
  }

  const list = Array.from(map.values())
    .map((parent) => ({
      ...parent,
      children: parent.children.sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { ok: true, data: list };
}

export const REGISTER_GENDERS = studentSchema.shape.gender.options;
export type RegisterGender = (typeof REGISTER_GENDERS)[number];
export type RegisterCategoryKey = StudentCategory | "Not set";

export type StudentRegisterRow = {
  key: string;
  className: string;
  section: string;
  total: number;
  genders: Record<RegisterGender, number>;
  categories: Record<RegisterCategoryKey, number>;
};

function createEmptyGenders(): Record<RegisterGender, number> {
  const counts = {} as Record<RegisterGender, number>;
  for (const gender of REGISTER_GENDERS) {
    counts[gender] = 0;
  }
  return counts;
}

function createEmptyCategories(): Record<RegisterCategoryKey, number> {
  const counts = {} as Record<RegisterCategoryKey, number>;
  for (const category of STUDENT_CATEGORIES) {
    counts[category] = 0;
  }
  counts["Not set"] = 0;
  return counts;
}

export async function getStudentRegisters(
  branch: StudentBranch | undefined,
  scope: StudentScope,
): Promise<StudentServiceResult<StudentRegisterRow[]>> {
  const checked = validateScope(scope);
  if (!checked.ok) return checked;
  if (branch && !checked.data.allowedBranches.includes(branch)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to view registers for this branch.",
    };
  }

  ensureNormalized();
  const map = new Map<string, StudentRegisterRow>();

  for (const student of store) {
    // Include active and inactive; exclude archived and withdrawn.
    if (student.deletedAt || student.withdrawnAt) continue;
    if (!studentBelongsToOrg(student, checked.data.organizationId)) continue;
    if (!isBranchAllowed(student, checked.data.allowedBranches)) continue;
    if (branch && resolveBranch(student.branch) !== branch) continue;

    const key = `${student.className}::${student.section}`;
    let row = map.get(key);
    if (!row) {
      row = {
        key,
        className: student.className,
        section: student.section,
        total: 0,
        genders: createEmptyGenders(),
        categories: createEmptyCategories(),
      };
      map.set(key, row);
    }

    row.total += 1;
    if (student.gender in row.genders) {
      row.genders[student.gender] += 1;
    }
    const categoryKey: RegisterCategoryKey = student.category ?? "Not set";
    row.categories[categoryKey] += 1;
  }

  const rows = Array.from(map.values()).sort((a, b) => {
    const classDiff =
      CLASS_NAMES.indexOf(a.className) - CLASS_NAMES.indexOf(b.className);
    if (classDiff !== 0) return classDiff;
    return (
      SECTIONS.indexOf(a.section as (typeof SECTIONS)[number]) -
      SECTIONS.indexOf(b.section as (typeof SECTIONS)[number])
    );
  });
  return { ok: true, data: rows };
}