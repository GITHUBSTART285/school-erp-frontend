
export type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

// Dashboard ke 9 required summary metrics
export type DashboardMetricKey =
  | "students"
  | "teachers"
  | "staff"
  | "attendance"
  | "fees"
  | "pending"
  | "expenses"
  | "enquiries"
  | "exams";

export type Kpi = {
  key: DashboardMetricKey;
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

  fees: {
    collected: number;
    pending: number;
    percent: number;
  };

  kpis: Kpi[];
};

// Existing admissions and attendance trends
export type TrendData = {
  month: string;
  value: number;
};

export type AttendanceTrendData = {
  day: string;
  value: number;
};

export type FeeTrendData = {
  month: string;
  amount: number;
};

// City / Branch comparison
// Metric values are nullable so real organization branches never display fabricated numbers.
export type BranchComparison = {
  branchId: string;
  branchName: string;
  branchCode?: string;
  isActive?: boolean;
  students: number | null;
  attendance: number | null;
  feeCollection: number | null;
};

// Admission conversion funnel
export type AdmissionFunnel = {
  stage: string;
  count: number;
};

// Monthly finance cashflow
export type FinanceCashflow = {
  month: string;
  income: number;
  expenses: number;
};

// Existing class distribution
export type ClassDistributionData = {
  name: string;
  value: number;
  color: string;
};

// Existing exam performance
export type ExamPerformanceData = {
  name: string;
  appeared: number;
  pass: number;
};

export type DashboardCharts = {
  admissions: TrendData[];
  attendance: AttendanceTrendData[];
  fees: FeeTrendData[];

  branchComparison: BranchComparison[];
  admissionsFunnel: AdmissionFunnel[];
  financeCashflow: FinanceCashflow[];

  classes: ClassDistributionData[];
  exams: ExamPerformanceData[];
  heatmap: number[][];
};

// Dashboard activity / audit stream
export type Activity = {
  id: string;
  type: "admission" | "payment" | "attendance" | "announcement" | "event";
  text: string;
  time: string;
  actor?: string;
  branchName?: string;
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

export type DashboardBranchOption = {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
};

export type DashboardAcademicYearOption = {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
  status: "active" | "upcoming" | "closed";
  isLocked: boolean;
};

export type DashboardContext = {
  organizationId: string;
  organizationName: string;
  branches: DashboardBranchOption[];
  academicYears: DashboardAcademicYearOption[];
  selectedBranchId: string | null;
  selectedBranch: DashboardBranchOption | null;
  selectedAcademicYearId: string | null;
  selectedAcademicYear: DashboardAcademicYearOption | null;
  isOrganizationWide: boolean;
  isActiveAcademicYear: boolean;
};

export type DashboardContextErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION"
  | "UNAVAILABLE";

export type DashboardSnapshot = {
  context: DashboardContext;
  /** True only when development demo metrics are safe to display for the selected context. */
  hasMetrics: boolean;
  unavailableReason: string | null;
  isDemoData: boolean;
  summary: DashboardSummary | null;
  charts: DashboardCharts | null;
  activities: Activity[];
  attention: AttentionItem[];
  events: EventItem[];
};

export type DashboardSnapshotResult =
  | { ok: true; data: DashboardSnapshot }
  | {
      ok: false;
      code: DashboardContextErrorCode;
      message: string;
      context?: DashboardContext;
    };
