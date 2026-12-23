
const encodePathParam = (value: string): string =>
  encodeURIComponent(value);

export const STUDENT_ENDPOINTS = {
  BASE: "/students",

  LIST: "/students",

  DETAILS: (id: string) =>
    `/students/${encodePathParam(id)}`,

  CREATE: "/students",

  UPDATE: (id: string) =>
    `/students/${encodePathParam(id)}`,

  DELETE: (id: string) =>
    `/students/${encodePathParam(id)}`,

  SEARCH: "/students/search",

  BY_CLASS: (classId: string) =>
    `/students/class/${encodePathParam(classId)}`,
} as const;
