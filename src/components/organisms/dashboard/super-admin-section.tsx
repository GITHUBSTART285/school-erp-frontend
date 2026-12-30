"use client";

import Link from "next/link";
import {
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck,
  CircleAlert,
  GraduationCap,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { buttonVariants } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { Separator } from "@/components/atoms/separator";
import { PermissionGate } from "@/components/molecules/permission-gate";
import { PERMISSIONS, ROLES } from "@/constants/rbac";
import { useRole } from "@/hooks/use-permission";
import { formatRupees } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DashboardSummary } from "@/types/dashboard/dashboard.types";

type SuperAdminSectionProps = {
  summary: DashboardSummary;
  previewMode?: boolean;
};

function findKpiValue(summary: DashboardSummary, key: string): string {
  return summary.kpis.find((item) => item.key === key)?.value ?? "—";
}

function OrgMetric({
  label,
  value,
  note,
  icon: Icon,
  cardClassName,
  labelClassName,
  iconClassName,
}: {
  label: string;
  value: string;
  note: string;
  icon?: LucideIcon;
  cardClassName?: string;
  labelClassName?: string;
  iconClassName?: string;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-lg border p-3",
        cardClassName ?? "border-border bg-muted/20",
      )}
    >
      <div className="flex items-start justify-between gap-1.5">
        <p
          className={cn(
            "truncate text-[11px] font-medium uppercase tracking-wide",
            labelClassName ?? "text-muted-foreground",
          )}
        >
          {label}
        </p>
        {Icon ? (
          <span
            className={cn(
              "inline-flex size-6 shrink-0 items-center justify-center rounded-md",
              iconClassName,
            )}
            aria-hidden="true"
          >
            <Icon className="size-3.5" />
          </span>
        ) : null}
      </div>
      <p className="mt-1 font-display text-lg font-semibold leading-tight tabular-nums text-foreground">
        {value}
      </p>
      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
        {note}
      </p>
    </div>
  );
}

/**
 * Super / Group Admin organization control section.
 * Strictly hidden when the user is unauthenticated (`null`) or lacks `SUPER_GROUP_ADMIN`.
 */
export function SuperAdminSection({
  summary,
  previewMode = false,
}: SuperAdminSectionProps) {
  const isSuperAdmin = useRole("SUPER_GROUP_ADMIN");
  const isDevPreview =
    previewMode === true && process.env.NODE_ENV === "development";

  if (!isSuperAdmin && !isDevPreview) {
    return null;
  }

  const registerAction = (
    <Link
      href="/settings/users/register"
      className={cn(
        buttonVariants({ variant: "default", size: "sm" }),
        "h-auto min-h-10 justify-start gap-2 px-3 py-2 text-left",
      )}
    >
      <UserPlus className="size-4 shrink-0" aria-hidden="true" />
      <span>Register New User</span>
    </Link>
  );

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="font-display text-xl font-semibold tracking-tight">
              Welcome, Super Admin
            </CardTitle>
            <Badge variant="secondary" className="gap-1 font-semibold">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              {ROLES.SUPER_GROUP_ADMIN.label}
            </Badge>
          </div>
          <CardDescription>
            Organization-level overview and central administration actions across authorized branches.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {isDevPreview ? (
            <Badge variant="secondary" className="text-[11px] font-medium">
              Development Preview
            </Badge>
          ) : null}
          <Badge variant="outline" className="text-[11px] font-medium">
            Demo data · Backend pending
          </Badge>
        </div>
      </CardHeader>

      <Separator />

      <CardContent className="space-y-5 p-5 sm:p-6">
        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-foreground">
            Organization Overview
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            <OrgMetric
              label="Total Schools"
              value="—"
              note="Backend pending"
              cardClassName="bg-muted/20 border-border"
            />
            <OrgMetric
              label="Total Students"
              value={findKpiValue(summary, "students")}
              note="Demo data"
              icon={GraduationCap}
              cardClassName="bg-blue-100 border-blue-300 dark:bg-blue-500/25 dark:border-blue-400/50"
              labelClassName="text-blue-800 dark:text-blue-200"
              iconClassName="bg-blue-200/80 text-blue-800 dark:bg-blue-500/35 dark:text-blue-200"
            />
            <OrgMetric
              label="Total Teachers"
              value={findKpiValue(summary, "teachers")}
              note="Demo data"
              icon={Users}
              cardClassName="bg-emerald-100 border-emerald-300 dark:bg-emerald-500/25 dark:border-emerald-400/50"
              labelClassName="text-emerald-800 dark:text-emerald-200"
              iconClassName="bg-emerald-200/80 text-emerald-800 dark:bg-emerald-500/35 dark:text-emerald-200"
            />
            <OrgMetric
              label="Total Staff"
              value={findKpiValue(summary, "staff")}
              note="Demo data"
              icon={Briefcase}
              cardClassName="bg-cyan-100 border-cyan-300 dark:bg-cyan-500/25 dark:border-cyan-400/50"
              labelClassName="text-cyan-800 dark:text-cyan-200"
              iconClassName="bg-cyan-200/80 text-cyan-800 dark:bg-cyan-500/35 dark:text-cyan-200"
            />
            <OrgMetric
              label="Overall Attendance"
              value={`${summary.attendance.percent}%`}
              note="Demo data"
              icon={CalendarCheck}
              cardClassName="bg-violet-100 border-violet-300 dark:bg-violet-500/25 dark:border-violet-400/50"
              labelClassName="text-violet-800 dark:text-violet-200"
              iconClassName="bg-violet-200/80 text-violet-800 dark:bg-violet-500/35 dark:text-violet-200"
            />
            <OrgMetric
              label="Fee Collection"
              value={formatRupees(summary.fees.collected)}
              note="Demo data"
              icon={Wallet}
              cardClassName="bg-orange-100 border-orange-300 dark:bg-orange-500/25 dark:border-orange-400/50"
              labelClassName="text-orange-800 dark:text-orange-200"
              iconClassName="bg-orange-200/80 text-orange-800 dark:bg-orange-500/35 dark:text-orange-200"
            />
            <OrgMetric
              label="Pending Fees"
              value={formatRupees(summary.fees.pending)}
              note="Demo data"
              icon={CircleAlert}
              cardClassName="bg-red-100 border-red-300 dark:bg-red-500/25 dark:border-red-400/50"
              labelClassName="text-red-800 dark:text-red-200"
              iconClassName="bg-red-200/80 text-red-800 dark:bg-red-500/35 dark:text-red-200"
            />
          </div>
        </div>

        <Separator />

        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-foreground">
            Super Admin Quick Actions
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {isDevPreview ? (
              registerAction
            ) : (
              <PermissionGate permission={PERMISSIONS.USERS_REGISTER}>
                {registerAction}
              </PermissionGate>
            )}

            <Link
              href="/settings/users"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-auto min-h-10 justify-start gap-2 px-3 py-2 text-left",
              )}
            >
              <Users className="size-4 shrink-0" aria-hidden="true" />
              <span>Manage Users</span>
            </Link>

            <Link
              href="/settings/branches"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-auto min-h-10 justify-start gap-2 px-3 py-2 text-left",
              )}
            >
              <Building2 className="size-4 shrink-0" aria-hidden="true" />
              <span>Manage Schools / Branches</span>
            </Link>

            <Link
              href="/reports"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-auto min-h-10 justify-start gap-2 px-3 py-2 text-left",
              )}
            >
              <BarChart3 className="size-4 shrink-0" aria-hidden="true" />
              <span>View Reports</span>
            </Link>

            <Link
              href="/settings/organization"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-auto min-h-10 justify-start gap-2 px-3 py-2 text-left",
              )}
            >
              <Settings className="size-4 shrink-0" aria-hidden="true" />
              <span>Organization Settings</span>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
