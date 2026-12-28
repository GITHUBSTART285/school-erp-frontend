"use client";

import Link from "next/link";
import {
  BarChart3,
  Building2,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button, buttonVariants } from "@/components/atoms/button";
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
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border bg-muted/20 p-3">
      <p className="truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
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
            />
            <OrgMetric
              label="Total Students"
              value={findKpiValue(summary, "students")}
              note="Demo data"
            />
            <OrgMetric
              label="Total Teachers"
              value={findKpiValue(summary, "teachers")}
              note="Demo data"
            />
            <OrgMetric
              label="Total Staff"
              value={findKpiValue(summary, "staff")}
              note="Demo data"
            />
            <OrgMetric
              label="Overall Attendance"
              value={`${summary.attendance.percent}%`}
              note="Demo data"
            />
            <OrgMetric
              label="Fee Collection"
              value={formatRupees(summary.fees.collected)}
              note="Demo data"
            />
            <OrgMetric
              label="Pending Fees"
              value={formatRupees(summary.fees.pending)}
              note="Demo data"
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

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              className="h-auto min-h-10 flex-col items-start gap-0.5 px-3 py-2 text-left"
            >
              <span className="flex items-center gap-2">
                <Building2 className="size-4 shrink-0" aria-hidden="true" />
                <span>Manage Schools / Branches</span>
              </span>
              <span className="pl-6 text-[10px] font-normal text-muted-foreground">
                Route pending
              </span>
            </Button>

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
              href="/settings"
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
