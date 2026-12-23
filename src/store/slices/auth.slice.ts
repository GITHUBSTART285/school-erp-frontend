
const encodePathParam = (value: string): string =>
  encodeURIComponent(value);

export const TEACHER_ENDPOINTS = {
  BASE: "/teachers",

  LIST: "/teachers",

  DETAILS: (id: string) =>
    `/teachers/${encodePathParam(id)}`,

  CREATE: "/teachers",

  UPDATE: (id: string) =>
    `/teachers/${encodePathParam(id)}`,

  DELETE: (id: string) =>
    `/teachers/${encodePathParam(id)}`,

  SEARCH: "/teachers/search",

  BY_DEPARTMENT: (departmentId: string) =>
    `/teachers/department/${encodePathParam(departmentId)}`,
} as const;
