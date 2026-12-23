
const encodePathParam = (value: string): string =>
  encodeURIComponent(value);

export const ATTENDANCE_ENDPOINTS = {
  BASE: "/attendance",

  LIST: "/attendance",

  DETAILS: (id: string) =>
    `/attendance/${encodePathParam(id)}`,

  MARK: "/attendance/mark",

  UPDATE: (id: string) =>
    `/attendance/${encodePathParam(id)}`,

  DELETE: (id: string) =>
    `/attendance/${encodePathParam(id)}`,

  BY_DATE: (date: string) =>
    `/attendance/date/${encodePathParam(date)}`,

  BY_CLASS: (classId: string) =>
    `/attendance/class/${encodePathParam(classId)}`,

  SUMMARY: "/attendance/summary",
} as const;
