"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, CalendarDays, RotateCcw } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import type { DashboardContext } from "@/types/dashboard/dashboard.types";

const selectCls =
  "h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:min-w-44";

export function DashboardContextBar({
  context,
}: {
  context: DashboardContext;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const activeYearId =
    context.academicYears.find((y) => y.status === "active")?.id ??
    context.academicYears[0]?.id ??
    null;

  const isDefaultView =
    context.isOrganizationWide &&
    context.selectedAcademicYearId === activeYearId;

  function navigate(nextBranchId: string | null, nextYearId: string | null) {
    const params = new URLSearchParams();
    if (nextBranchId && nextBranchId !== "all") {
      params.set("branch", nextBranchId);
    }
    if (nextYearId && nextYearId !== activeYearId) {
      params.set("year", nextYearId);
    }
    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `/dashboard?${qs}` : "/dashboard");
    });
  }

  return (
    <section
      aria-label="Dashboard branch and academic year filters"
      aria-busy={pending}
      className="flex flex-col gap-3 rounded-xl border bg-card p-3.5 shadow-sm lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge variant="secondary" className="gap-1.5 font-medium">
          <Building2 className="size-3.5" aria-hidden="true" />
          {context.isOrganizationWide
            ? `All Branches · ${context.organizationName}`
            : `${context.selectedBranch?.name ?? "Branch"} (${context.selectedBranch?.code ?? ""})`}
        </Badge>
        {context.selectedAcademicYear ? (
          <Badge variant="outline" className="gap-1.5 font-medium">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            AY {context.selectedAcademicYear.label}
            <span className="capitalize text-muted-foreground">
              · {context.selectedAcademicYear.status}
            </span>
          </Badge>
        ) : null}
        {pending ? (
          <span className="text-muted-foreground" role="status">
            Updating view...
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="sr-only" htmlFor="dashboard-branch-select">
          Filter dashboard by branch
        </label>
        <select
          id="dashboard-branch-select"
          value={context.selectedBranchId ?? "all"}
          disabled={pending}
          onChange={(event) => {
            const val = event.target.value;
            navigate(val === "all" ? null : val, context.selectedAcademicYearId);
          }}
          className={selectCls}
        >
          <option value="all">
            All Branches ({context.branches.length})
          </option>
          {context.branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name} ({branch.code})
              {!branch.isActive ? " — Inactive" : ""}
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor="dashboard-year-select">
          Filter dashboard by academic year
        </label>
        <select
          id="dashboard-year-select"
          value={context.selectedAcademicYearId ?? ""}
          disabled={pending || context.academicYears.length === 0}
          onChange={(event) => {
            navigate(context.selectedBranchId, event.target.value || null);
          }}
          className={selectCls}
        >
          {context.academicYears.length === 0 ? (
            <option value="">No academic years</option>
          ) : (
            context.academicYears.map((year) => (
              <option key={year.id} value={year.id}>
                AY {year.label} ({year.status})
              </option>
            ))
          )}
        </select>

        {!isDefaultView ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => navigate(null, activeYearId)}
            className="h-9 gap-1.5 px-3"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Reset to Organization-Wide
          </Button>
        ) : null}
      </div>
    </section>
  );
}
