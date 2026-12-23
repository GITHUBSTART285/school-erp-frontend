import type { Student, StudentInput } from "@/features/students/types/student.types";

export type StudentQuery = {
  q?: string;
  className?: string;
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
const g = globalThis as unknown as { __students?: Student[]; __studentSeq?: number };
const store: Student[] = (g.__students ??= []);

function nextAdmissionNo() {
  g.__studentSeq = (g.__studentSeq ?? 1000) + 1;
  return `ADM-${g.__studentSeq}`;
}

export async function queryStudents(query: StudentQuery): Promise<StudentPage> {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.max(1, query.pageSize ?? 10);
  const q = query.q?.trim().toLowerCase();

  const filtered = store.filter((s) => {
    if (query.className && s.className !== query.className) return false;
    if (!q) return true;
    return [s.name, s.admissionNo, s.guardian, s.phone].some((v) => v.toLowerCase().includes(q));
  });

  const total = filtered.length;
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function createStudent(input: StudentInput): Promise<Student> {
  const student: Student = { ...input, id: crypto.randomUUID(), admissionNo: nextAdmissionNo() };
  store.unshift(student);
  return student;
}

export async function updateStudent(id: string, input: StudentInput): Promise<Student | null> {
  const i = store.findIndex((s) => s.id === id);
  if (i === -1) return null;
  store[i] = { ...store[i], ...input };
  return store[i];
}

export async function deleteStudent(id: string): Promise<boolean> {
  const i = store.findIndex((s) => s.id === id);
  if (i === -1) return false;
  store.splice(i, 1);
  return true;
}