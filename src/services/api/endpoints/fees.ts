
const encodePathParam = (value: string): string =>
  encodeURIComponent(value);

export const FEE_ENDPOINTS = {
  BASE: "/fees",

  LIST: "/fees",

  DETAILS: (id: string) =>
    `/fees/${encodePathParam(id)}`,

  CREATE: "/fees",

  UPDATE: (id: string) =>
    `/fees/${encodePathParam(id)}`,

  DELETE: (id: string) =>
    `/fees/${encodePathParam(id)}`,

  PAYMENTS: "/fees/payments",

  PAYMENT_DETAILS: (id: string) =>
    `/fees/payments/${encodePathParam(id)}`,

  COLLECT_PAYMENT: "/fees/payments/collect",

  STUDENT_FEES: (studentId: string) =>
    `/fees/student/${encodePathParam(studentId)}`,

  SUMMARY: "/fees/summary",
} as const;
