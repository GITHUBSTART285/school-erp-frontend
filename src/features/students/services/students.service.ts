import type {
  BranchTransferRecord,
  Student,
  StudentBranch,
  StudentDocument,
  StudentInput,
} from "@/features/students/types/student.types";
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
} from "@/features/students/schemas/student.schema";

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

function ensureNormalized() {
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

export async function queryStudents(query: StudentQuery): Promise<StudentPage> {
  ensureNormalized();
  const rawPage = query.page ?? 1;
  const requestedPage = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
  const rawPageSize = query.pageSize ?? 10;
  const pageSize = Number.isFinite(rawPageSize) ? Math.max(1, Math.floor(rawPageSize)) : 10;
  const q = query.q?.trim().toLowerCase();

  const filtered = store.filter((s) => {
    if (s.deletedAt) return false;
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
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}

export async function getStudentById(id: string): Promise<Student | null> {
  ensureNormalized();
  return store.find((s) => s.id === id && !s.deletedAt) ?? null;
}

function syncSharedGuardians(
  guardians: Student["guardians"],
  sourceStudentId: string,
) {
  const byId = new Map(guardians.map((g) => [g.id, g]));
  for (let i = 0; i < store.length; i += 1) {
    const other = store[i];
    if (other.id === sourceStudentId) continue;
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

export async function createStudent(input: StudentInput): Promise<Student> {
  ensureNormalized();
  const branch = input.branch;
  const student: Student = {
    ...input,
    branch,
    id: crypto.randomUUID(),
    admissionNo: nextAdmissionNo(),
    rollNumber: nextRollNumber(branch, input.className, input.section),
    documents: [],
    transferHistory: [],
  };
  store.unshift(student);
  syncSharedGuardians(student.guardians, student.id);
  return student;
}

export async function updateStudent(id: string, input: StudentInput): Promise<Student | null> {
  ensureNormalized();
  const i = store.findIndex((s) => s.id === id && !s.deletedAt);
  if (i === -1) return null;
  const current = store[i];
  if (current.withdrawnAt) return null;
  const branch = resolveBranch(current.branch);
  const classChanged =
    current.className !== input.className || current.section !== input.section;
  store[i] = {
    ...current,
    ...input,
    branch,
    rollNumber: classChanged
      ? nextRollNumber(branch, input.className, input.section)
      : current.rollNumber,
    documents: current.documents ?? [],
    transferHistory: current.transferHistory ?? [],
  };
  syncSharedGuardians(store[i].guardians, store[i].id);
  return store[i];
}

export async function deleteStudent(id: string): Promise<boolean> {
  ensureNormalized();
  const i = store.findIndex((s) => s.id === id && !s.deletedAt);
  if (i === -1) return false;
  store[i] = { ...store[i], deletedAt: new Date().toISOString() };
  return true;
}

export async function addStudentDocument(
  studentId: string,
  meta: StudentDocumentMeta,
): Promise<StudentDocument | null> {
  ensureNormalized();
  const i = store.findIndex((s) => s.id === studentId && !s.deletedAt);
  if (i === -1 || store[i].withdrawnAt) return null;
  const doc: StudentDocument = {
    ...meta,
    id: crypto.randomUUID(),
    uploadedAt: new Date().toISOString(),
  };
  store[i] = {
    ...store[i],
    documents: [...(store[i].documents ?? []), doc],
  };
  return doc;
}

export async function removeStudentDocument(
  studentId: string,
  documentId: string,
): Promise<boolean> {
  ensureNormalized();
  const i = store.findIndex((s) => s.id === studentId && !s.deletedAt);
  if (i === -1 || store[i].withdrawnAt) return false;
  const docs = store[i].documents ?? [];
  const nextDocs = docs.filter((doc) => doc.id !== documentId);
  if (nextDocs.length === docs.length) return false;
  store[i] = {
    ...store[i],
    documents: nextDocs,
  };
  return true;
}

export async function getActiveStudentsByClassSection(
  className: string,
  section: string,
  branch: StudentBranch = DEMO_BRANCHES[0],
): Promise<Student[]> {
  ensureNormalized();
  return store
    .filter(
      (s) =>
        !s.deletedAt &&
        !s.withdrawnAt &&
        s.status === "active" &&
        resolveBranch(s.branch) === branch &&
        s.className === className &&
        s.section === section,
    )
    .sort((a, b) => a.rollNumber - b.rollNumber);
}

export type PromoteStudentsResult =
  | { ok: true; count: number }
  | { ok: false; message: string };

export async function promoteStudents(
  input: PromoteStudentsInput,
): Promise<PromoteStudentsResult> {
  ensureNormalized();

  const sourceLabel = `${input.branch} · ${input.sourceClassName}-${input.sourceSection}`;
  const candidates: Student[] = [];

  for (const id of input.studentIds) {
    const found = store.find((s) => s.id === id);
    if (!found) {
      return { ok: false, message: "One or more selected students were not found." };
    }
    if (found.deletedAt) {
      return {
        ok: false,
        message: `${found.name} (${found.admissionNo}) is archived and cannot be promoted.`,
      };
    }
    if (found.withdrawnAt) {
      return {
        ok: false,
        message: `${found.name} (${found.admissionNo}) is withdrawn and cannot be promoted.`,
      };
    }
    if (found.status !== "active") {
      return {
        ok: false,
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
  | { ok: true; student: Student }
  | { ok: false; message: string };

export async function transferStudentBranch(
  id: string,
  input: TransferBranchInput,
): Promise<TransferStudentBranchResult> {
  ensureNormalized();
  const i = store.findIndex((s) => s.id === id);
  if (i === -1) return { ok: false, message: "Student not found." };
  const current = store[i];
  if (current.deletedAt) {
    return { ok: false, message: "Archived students cannot be transferred." };
  }
  if (current.withdrawnAt) {
    return { ok: false, message: "Withdrawn students cannot be transferred." };
  }
  if (current.status !== "active") {
    return { ok: false, message: "Only active students can be transferred." };
  }
  const fromBranch = resolveBranch(current.branch);
  if (input.targetBranch === fromBranch) {
    return {
      ok: false,
      message: "Target branch must be different from the current branch.",
    };
  }

  const record: BranchTransferRecord = {
    id: crypto.randomUUID(),
    fromBranch,
    toBranch: input.targetBranch,
    transferredAt: input.transferredAt,
    reason: input.reason,
    previousRollNumber: current.rollNumber,
  };

  store[i] = {
    ...current,
    branch: input.targetBranch,
    rollNumber: nextRollNumber(
      input.targetBranch,
      current.className,
      current.section,
    ),
    transferHistory: [...(current.transferHistory ?? []), record],
  };

  return { ok: true, student: store[i] };
}

export type WithdrawStudentResult =
  | { ok: true; student: Student }
  | { ok: false; message: string };

export async function withdrawStudent(
  id: string,
  input: WithdrawStudentInput,
): Promise<WithdrawStudentResult> {
  ensureNormalized();
  const i = store.findIndex((s) => s.id === id && !s.deletedAt);
  if (i === -1) return { ok: false, message: "Student not found." };
  if (store[i].withdrawnAt) {
    return { ok: false, message: "Student is already withdrawn." };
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

export async function searchGuardians(query?: string): Promise<GuardianOption[]> {
  ensureNormalized();
  const q = query?.trim().toLowerCase() ?? "";
  const map = new Map<string, GuardianOption>();

  for (const student of store) {
    if (student.deletedAt) continue;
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

  return Array.from(map.values())
    .filter((option) =>
      q
        ? option.name.toLowerCase().includes(q) ||
          option.phone.toLowerCase().includes(q)
        : true,
    )
    .sort((a, b) => a.name.localeCompare(b.name));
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

export async function getParentsList(): Promise<ParentSummary[]> {
  ensureNormalized();
  const map = new Map<string, ParentSummary>();

  for (const student of store) {
    if (student.deletedAt) continue;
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

  return Array.from(map.values())
    .map((parent) => ({
      ...parent,
      children: parent.children.sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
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
  branch?: StudentBranch,
): Promise<StudentRegisterRow[]> {
  ensureNormalized();
  const map = new Map<string, StudentRegisterRow>();

  for (const student of store) {
    // Include active and inactive; exclude archived and withdrawn.
    if (student.deletedAt || student.withdrawnAt) continue;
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

  return Array.from(map.values()).sort((a, b) => {
    const classDiff =
      CLASS_NAMES.indexOf(a.className) - CLASS_NAMES.indexOf(b.className);
    if (classDiff !== 0) return classDiff;
    return (
      SECTIONS.indexOf(a.section as (typeof SECTIONS)[number]) -
      SECTIONS.indexOf(b.section as (typeof SECTIONS)[number])
    );
  });
}