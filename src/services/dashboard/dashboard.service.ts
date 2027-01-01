
import { hasRole } from "@/lib/rbac";
import { resolveAdmissionScope } from "@/services/admissions/admissions.queries";
import {
  getAdmissionDashboardMetrics,
  type AdmissionScope,
} from "@/services/admissions/admissions.service";
import { isDevAuthEnabled } from "@/services/dev/dev-auth.store";
import {
  getMyOrganization,
  listOrganizationBranches,
} from "@/services/organization/organization.service";
import { getSchoolConfig } from "@/services/settings/school-config.service";
import { CLASS_NAMES } from "@/schemas/students/student.schema";
import type {
  Activity,
  ApiResponse,
  AttentionItem,
  DashboardCharts,
  DashboardContext,
  DashboardSnapshotResult,
  DashboardSummary,
  EventItem,
} from "@/types/dashboard/dashboard.types";
import type { AuthUser } from "@/types/rbac/rbac.types";

/**
 * Dashboard service
 *
 * Current mode: Static demo data.
 * Future mode: Spring Boot dashboard API.
 *
 * Keep the response structure stable so UI components
 * do not need unnecessary changes during API integration.
 */

const ok = <T,>(data: T): ApiResponse<T> => ({
  success: true,
  data,
});

// --------------------------------------------------
// Attendance heatmap demo data
// --------------------------------------------------

const HEAT_PATTERN = [
  "33233",
  "32333",
  "23332",
  "33332",
  "33323",
  "23333",
  "33233",
  "33332",
  "22333",
  "33323",
  "32333",
  "33333",
  "23323",
  "33232",
  "32233",
] as const;

const HEATMAP = HEAT_PATTERN.map((pattern) =>
  [...pattern].map(Number).concat(2),
);

// --------------------------------------------------
// Dashboard summary
// --------------------------------------------------

const SUMMARY: DashboardSummary = {
  attendance: {
    percent: 94.2,
        present: 1099,
    absent: 68,
    unmarkedClasses: 3,
  },

  fees: {
    collected: 840000,
    pending: 210000,
    percent: 80,
  },

  kpis: [
    {
      key: "students",
      label: "Active Students",
      value: "1,248",
      note: "↑ 5% vs last year (demo)",
      positive: true,
      spark: [28, 24, 26, 16, 18, 6],
    },
    {
      key: "teachers",
      label: "Teachers",
      value: "86",
      note: "↑ 2% vs last year (demo)",
      positive: true,
      spark: [26, 22, 25, 18, 14, 10],
    },
    {
      key: "staff",
      label: "Staff",
      value: "42",
      note: "↑ 1% vs last year (demo)",
      positive: true,
      spark: [24, 26, 20, 22, 16, 12],
    },
    {
      key: "attendance",
      label: "Today's Attendance",
      value: "94.2%",
      note: "↑ 1.1% vs yesterday (demo)",
      positive: true,
      spark: [26, 16, 22, 10, 14, 6],
    },
    {
      key: "fees",
      label: "Monthly Fee Collection",
      value: "₹8.4L",
      note: "↑ 8.5% this month (demo)",
      positive: true,
      spark: [28, 20, 24, 12, 16, 8],
    },
    {
      key: "pending",
      label: "Pending Dues",
      value: "₹2.1L",
      note: "31 invoices overdue (demo)",
      positive: false,
      spark: [8, 18, 10, 22, 14, 24],
    },
    {
      key: "expenses",
      label: "Monthly Expenses",
      value: "₹3.2L",
      note: "Demo data",
      positive: false,
      spark: [12, 16, 14, 20, 18, 22],
    },
    {
      key: "enquiries",
      label: "Open Admission Enquiries",
      value: "48",
      note: "Demo in-memory count",
      positive: true,
      spark: [10, 14, 12, 18, 20, 24],
    },
    {
      key: "exams",
      label: "Upcoming Exams",
      value: "3",
      note: "Scheduled exams (demo)",
      positive: true,
      spark: [24, 22, 26, 14, 16, 8],
    },
  ],
};

// --------------------------------------------------
// Dashboard charts and analytics
// --------------------------------------------------

const CHARTS: DashboardCharts = {
  // Admission trend
  admissions: [
    { month: "Apr", value: 80 },
    { month: "May", value: 95 },
    { month: "Jun", value: 120 },
    { month: "Jul", value: 140 },
    { month: "Aug", value: 160 },
    { month: "Sep", value: 145 },
    { month: "Oct", value: 130 },
  ],

  // Attendance trend
  attendance: [
    { day: "Mon", value: 88 },
    { day: "Tue", value: 90 },
    { day: "Wed", value: 92 },
    { day: "Thu", value: 94 },
    { day: "Fri", value: 95 },
    { day: "Sat", value: 93 },
    { day: "Sun", value: 94 },
  ],

  // Monthly fee collection (₹ lakh) — demo data
  fees: [
    { month: "Apr", amount: 4.2 },
    { month: "May", amount: 4.8 },
    { month: "Jun", amount: 5.1 },
    { month: "Jul", amount: 5.6 },
    { month: "Aug", amount: 6.1 },
    { month: "Sep", amount: 7.0 },
    { month: "Oct", amount: 8.4 },
  ],

  // City / branch comparison — populated dynamically from organization-scoped
  // branches in getDashboardSnapshot() with null metrics until backend API is connected.
  branchComparison: [],

  // Admission conversion funnel
  admissionsFunnel: [
    { stage: "Enquiries", count: 240 },
    { stage: "Applications", count: 160 },
    { stage: "Interactions", count: 110 },
    { stage: "Admissions", count: 72 },
  ],

  // Monthly income vs expenses (₹) — demo data
  financeCashflow: [
    { month: "Apr", income: 420000, expenses: 260000 },
    { month: "May", income: 480000, expenses: 280000 },
    { month: "Jun", income: 510000, expenses: 300000 },
    { month: "Jul", income: 560000, expenses: 320000 },
    { month: "Aug", income: 610000, expenses: 340000 },
    { month: "Sep", income: 700000, expenses: 310000 },
    { month: "Oct", income: 840000, expenses: 320000 },
  ],

  // Existing class distribution
  classes: [
    { name: "Nursery", value: 12, color: "#1d4ed8" },
    { name: "Primary", value: 28, color: "#60a5fa" },
    { name: "Middle", value: 32, color: "#059669" },
    { name: "Secondary", value: 18, color: "#ea580c" },
    { name: "Senior Sec.", value: 10, color: "#7c3aed" },
  ],

  // Existing exam performance
  exams: [
    { name: CLASS_NAMES[8], appeared: 98, pass: 85 },
    { name: CLASS_NAMES[9], appeared: 96, pass: 82 },
    { name: CLASS_NAMES[10], appeared: 94, pass: 80 },
    { name: CLASS_NAMES[11], appeared: 92, pass: 81 },
    { name: CLASS_NAMES[12], appeared: 90, pass: 82 },
  ],

  heatmap: HEATMAP,
};

// --------------------------------------------------
// Recent activity demo data
// --------------------------------------------------

const ACTIVITIES: Activity[] = [
  {
    id: "activity-1",
    type: "admission",
    text: "New admission recorded (demo)",
    time: "2 hrs ago",
    actor: "Admin",
  },
  {
    id: "activity-2",
    type: "payment",
    text: "Fee payment received: ₹25,000 (demo)",
    time: "3 hrs ago",
    actor: "Accounts",
  },
  {
    id: "activity-3",
    type: "attendance",
    text: `Attendance updated for ${CLASS_NAMES[10]} (demo)`,
    time: "4 hrs ago",
    actor: "Teacher",
  },
  {
    id: "activity-4",
    type: "announcement",
    text: "Parent-teacher meeting announcement (demo)",
    time: "5 hrs ago",
    actor: "Admin",
  },
];

// --------------------------------------------------
// Attention items
// --------------------------------------------------

const ATTENTION: AttentionItem[] = [
  {
    id: "attention-1",
    count: 31,
    text: "Invoices overdue 15+ days",
    tone: "warn",
  },
  {
    id: "attention-2",
    count: 1,
    text: "Attendance correction pending",
    tone: "notice",
  },
];

// --------------------------------------------------
// Upcoming events
// --------------------------------------------------

const EVENTS: EventItem[] = [
  {
    id: "event-1",
    month: "Jan",
    day: "05",
    title: "Upcoming examination",
    meta: "Academic schedule · Demo",
  },
  {
    id: "event-2",
    month: "Jan",
    day: "12",
    title: "Academic review",
    meta: "School administration · Demo",
  },
];

// --------------------------------------------------
// Dashboard service functions
// --------------------------------------------------
//
// CACHING & TENANT ISOLATION POLICY:
// - Global unscoped `"use cache"` has been intentionally removed from all
//   dashboard helpers so authorization- and tenant-sensitive data cannot be
//   shared across organizations, branches, or roles once connected to a real
//   multi-tenant backend.
// - All helpers execute dynamically per request until tenant-scoped caching
//   keys (e.g. `(organizationId, branchId ?? "all", academicYearId)`) and
//   backend enforcement are integrated.
// - Admissions metrics are read ONLY when a verified `AdmissionScope` is
//   supplied; without scope, no global admissions records are queried.

export async function getDashboardSummary(
  admissionScope?: AdmissionScope,
): Promise<ApiResponse<DashboardSummary>> {
  let openEnquiriesValue = "—";
  if (admissionScope) {
    const metricsRes = await getAdmissionDashboardMetrics(admissionScope);
    if (metricsRes.ok) {
      openEnquiriesValue = metricsRes.data.openEnquiries.toLocaleString("en-IN");
    }
  }

  return ok({
    ...SUMMARY,
    kpis: SUMMARY.kpis.map((kpi) =>
      kpi.key === "enquiries" ? { ...kpi, value: openEnquiriesValue } : kpi,
    ),
  });
}

export async function getDashboardCharts(
  admissionScope?: AdmissionScope,
): Promise<ApiResponse<DashboardCharts>> {
  let funnel: DashboardCharts["admissionsFunnel"] = [];
  if (admissionScope) {
    const metricsRes = await getAdmissionDashboardMetrics(admissionScope);
    if (metricsRes.ok) {
      funnel = metricsRes.data.funnel;
    }
  }

  return ok({
    ...CHARTS,
    admissionsFunnel: funnel,
  });
}

export async function getRecentActivities(): Promise<
  ApiResponse<Activity[]>
> {
  return ok(ACTIVITIES);
}

export async function getAttentionItems(): Promise<
  ApiResponse<AttentionItem[]>
> {
  return ok(ATTENTION);
}

export async function getUpcomingEvents(): Promise<
  ApiResponse<EventItem[]>
> {
  return ok(EVENTS);
}

/**
 * Server-validated Super Admin dashboard snapshot scoped strictly to the
 * authenticated actor's organization, selected branch, and academic year.
 *
 * Security & honesty rules:
 * - Production mode fails closed (`UNAVAILABLE`); never serves demo numbers.
 * - Rejects unauthorized/foreign `branchId` and invalid `academicYearId`.
 * - Does NOT silently bridge organization-domain branch IDs to `DEMO_BRANCHES`.
 * - When per-branch or non-active-year backend data is unavailable, sets
 *   `hasMetrics: false` with an explicit explanation instead of inventing numbers.
 */
export async function getDashboardSnapshot(
  actor: AuthUser | null,
  rawParams: { branchId?: string | null; academicYearId?: string | null } = {},
): Promise<DashboardSnapshotResult> {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message:
        "Consolidated dashboard analytics are paused until the Spring Boot API is connected.",
    };
  }

  if (!actor) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    };
  }

  if (!hasRole(actor, "SUPER_GROUP_ADMIN")) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message:
        "Only Super / Group Admin accounts can access the global dashboard.",
    };
  }

  const orgId =
    typeof actor.organizationId === "string" ? actor.organizationId.trim() : "";
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }

  const [orgRes, branchesRes, configRes] = await Promise.all([
    getMyOrganization(actor),
    listOrganizationBranches(actor),
    getSchoolConfig(actor),
  ]);

  if (!orgRes.ok) {
    return { ok: false, code: orgRes.code, message: orgRes.message };
  }
  if (!branchesRes.ok) {
    return { ok: false, code: branchesRes.code, message: branchesRes.message };
  }
  if (!configRes.ok) {
    return { ok: false, code: configRes.code, message: configRes.message };
  }

  const branches = branchesRes.data.map((b) => ({
    id: b.id,
    name: b.name,
    code: b.code,
    isActive: b.isActive,
  }));
  const academicYears = configRes.data.academicYears.map((y) => ({
    id: y.id,
    label: y.label,
    startDate: y.startDate,
    endDate: y.endDate,
    status: y.status,
    isLocked: y.isLocked,
  }));

  const activeYear =
    academicYears.find((y) => y.status === "active") ?? academicYears[0] ?? null;

  const requestedBranchId =
    typeof rawParams.branchId === "string" && rawParams.branchId.trim()
      ? rawParams.branchId.trim()
      : null;
  const requestedYearId =
    typeof rawParams.academicYearId === "string" && rawParams.academicYearId.trim()
      ? rawParams.academicYearId.trim()
      : null;

  const baseContext: DashboardContext = {
    organizationId: orgRes.data.id,
    organizationName: orgRes.data.name,
    branches,
    academicYears,
    selectedBranchId: null,
    selectedBranch: null,
    selectedAcademicYearId: activeYear?.id ?? null,
    selectedAcademicYear: activeYear,
    isOrganizationWide: true,
    isActiveAcademicYear: activeYear ? activeYear.status === "active" : false,
  };

  if (requestedBranchId && requestedBranchId !== "all") {
    const branch = branches.find((b) => b.id === requestedBranchId);
    if (!branch) {
      return {
        ok: false,
        code: "NOT_FOUND",
        message:
          "The requested branch was not found in your organization or you are not authorized to view it.",
        context: baseContext,
      };
    }
    baseContext.selectedBranchId = branch.id;
    baseContext.selectedBranch = branch;
    baseContext.isOrganizationWide = false;
  }

  if (requestedYearId) {
    const year = academicYears.find((y) => y.id === requestedYearId);
    if (!year) {
      return {
        ok: false,
        code: "VALIDATION",
        message:
          "The selected academic year is not valid for your organization.",
        context: baseContext,
      };
    }
    baseContext.selectedAcademicYearId = year.id;
    baseContext.selectedAcademicYear = year;
    baseContext.isActiveAcademicYear = year.status === "active";
  }

  // Branch-specific metrics and historical/upcoming academic years are not yet
  // partitioned in the backend. Never fabricate per-branch or historical figures.
  if (!baseContext.isOrganizationWide) {
    return {
      ok: true,
      data: {
        context: baseContext,
        hasMetrics: false,
        unavailableReason: `Per-branch live analytics for "${baseContext.selectedBranch?.name ?? "selected branch"}" (${baseContext.selectedBranch?.code ?? ""}) require Spring Boot backend integration. Demo metrics are not silently bridged to organization branch IDs.`,
        isDemoData: true,
        summary: null,
        charts: null,
        activities: [],
        attention: [],
        events: [],
      },
    };
  }

  if (!baseContext.isActiveAcademicYear && baseContext.selectedAcademicYear) {
    return {
      ok: true,
      data: {
        context: baseContext,
        hasMetrics: false,
        unavailableReason: `Historical/upcoming analytics for academic year ${baseContext.selectedAcademicYear.label} (${baseContext.selectedAcademicYear.status}) require backend database queries. Switch back to the active academic year to inspect current demo metrics.`,
        isDemoData: true,
        summary: null,
        charts: null,
        activities: [],
        attention: [],
        events: [],
      },
    };
  }

  const admissionScopeRes = resolveAdmissionScope(actor);
  const admissionScope = admissionScopeRes.ok
    ? admissionScopeRes.data
    : undefined;

  const [summaryRes, chartsRes, activitiesRes, attentionRes, eventsRes] =
    await Promise.all([
      getDashboardSummary(admissionScope),
      getDashboardCharts(admissionScope),
      getRecentActivities(),
      getAttentionItems(),
      getUpcomingEvents(),
    ]);

  const branchComparison = branches.map((branch) => ({
    branchId: branch.id,
    branchName: branch.name,
    branchCode: branch.code,
    isActive: branch.isActive,
    students: null,
    attendance: null,
    feeCollection: null,
  }));

  return {
    ok: true,
    data: {
      context: baseContext,
      hasMetrics: true,
      unavailableReason: null,
      isDemoData: true,
      summary: summaryRes.data,
      charts: {
        ...chartsRes.data,
        branchComparison,
      },
      activities: activitiesRes.data,
      attention: attentionRes.data,
      events: eventsRes.data,
    },
  };
}
