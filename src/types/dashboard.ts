export type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type Kpi = {
  key:
    | "students"
    | "teachers"
    | "employees"
    | "classes"
    | "attendance"
    | "fees"
    | "pending"
    | "exams";
  label: string;
  value: string;
  note: string;
  positive: boolean;
  spark: number[];
};

export type DashboardSummary = {
  attendance: {
    percent: number;
    present: number;
    absent: number;
    unmarkedClasses: number;
  };
  fees: { collected: number; pending: number; percent: number };
  kpis: Kpi[];
};

export type DashboardCharts = {
  admissions: { month: string; value: number }[];
  attendance: { day: string; value: number }[];
  fees: { month: string; amount: number }[];
  classes: { name: string; value: number; color: string }[];
  exams: { name: string; appeared: number; pass: number }[];
  heatmap: number[][]; // 12 classes x 6 days, level 0-3
};

export type Activity = {
  id: string;
  type: "admission" | "payment" | "attendance" | "announcement" | "event";
  text: string;
  time: string;
};

export type AttentionItem = {
  id: string;
  count: number;
  text: string;
  tone: "warn" | "info" | "notice";
};

export type EventItem = {
  id: string;
  month: string;
  day: string;
  title: string;
  meta: string;
};