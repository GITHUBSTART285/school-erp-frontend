"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  Lock,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from "lucide-react";

import {
  activateAcademicYearAction,
  lockAcademicYearAction,
  removeBranchPolicyOverrideAction,
} from "@/app/(dashboard)/settings/school-config/actions";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { cn } from "@/lib/utils";
import type { Branch } from "@/types/organization/organization.types";
import type {
  CentralPolicy,
  SchoolConfigSnapshot,
} from "@/types/settings/school-config.types";
import { AddAcademicYearDialog } from "./add-academic-year-dialog";
import { AddOverrideDialog } from "./add-override-dialog";
import { CentralDefaultsPanel } from "./central-defaults-panel";
import { EditCentralPolicyDialog } from "./edit-central-policy-dialog";

type TabId = "settings" | "years" | "policies";

export function SchoolConfigManager({
  snapshot,
  branches,
}: {
  snapshot: SchoolConfigSnapshot;
  branches: Branch[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("settings");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [addingYear, setAddingYear] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<CentralPolicy | null>(null);
  const [addingOverride, setAddingOverride] = useState(false);
  const [pendingAction, startAction] = useTransition();

  const branchById = useMemo(
    () => new Map(branches.map((b) => [b.id, b])),
    [branches],
  );
  const policyByKey = useMemo(
    () => new Map(snapshot.policies.map((p) => [p.key, p])),
    [snapshot.policies],
  );
  const overrideablePolicies = useMemo(
    () =>
      snapshot.policies.filter(
        (policy) => policy.allowBranchOverride && !policy.isLocked,
      ),
    [snapshot.policies],
  );

  function showSuccess(message: string) {
    setErrorBanner(null);
    setNotice(message);
    router.refresh();
  }

  function runQuickAction(
    fn: () => Promise<{ ok: boolean; message: string }>,
  ) {
    setErrorBanner(null);
    startAction(async () => {
      try {
        const res = await fn();
        if (res.ok) {
          showSuccess(res.message);
        } else {
          setErrorBanner(res.message);
        }
      } catch {
        setErrorBanner("Operation failed. Please try again.");
      }
    });
  }

  const tabs: { id: TabId; label: string; icon: typeof Settings }[] = [
    { id: "settings", label: "Central Defaults", icon: Settings },
    { id: "years", label: "Academic Years", icon: CalendarDays },
    { id: "policies", label: "Policies & Branch Overrides", icon: ShieldCheck },
  ];

  return (
    <div className="space-y-component">
      <div
        role="tablist"
        aria-label="School configuration sections"
        className="flex flex-wrap gap-1.5"
      >
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.id);
                setErrorBanner(null);
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary/20 bg-primary/10 text-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      {notice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-success/20 bg-success/10 px-3.5 py-2.5 text-sm text-success"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="rounded-sm p-0.5 hover:bg-success/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {errorBanner ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/20 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {errorBanner}
        </p>
      ) : null}

      {tab === "settings" ? (
        <CentralDefaultsPanel
          settings={snapshot.settings}
          onSuccess={showSuccess}
        />
      ) : null}

      {tab === "years" ? (
        <Card className="gap-0 overflow-hidden py-0">
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Academic Years</h2>
              <Badge variant="secondary" className="text-[11px] tabular-nums">
                {snapshot.academicYears.length}
              </Badge>
            </div>
            <Button
              type="button"
              size="sm"
              className="h-8 px-3"
              onClick={() => setAddingYear(true)}
            >
              <Plus aria-hidden="true" />
              Add Academic Year
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table aria-label="Academic years" className="w-full text-left text-sm">
              <thead className="bg-muted/60">
                <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="px-4 py-2.5">Label</th>
                  <th scope="col" className="px-4 py-2.5">Start Date</th>
                  <th scope="col" className="px-4 py-2.5">End Date</th>
                  <th scope="col" className="px-4 py-2.5">Status</th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {snapshot.academicYears.map((year) => (
                  <tr key={year.id} className="hover:bg-muted/40">
                    <td className="px-4 py-2.5 font-medium">{year.label}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-muted-foreground">
                      {year.startDate}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-muted-foreground">
                      {year.endDate}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={year.status === "active" ? "default" : "secondary"}
                          className="text-[11px] capitalize"
                        >
                          {year.status}
                        </Badge>
                        {year.isLocked ? (
                          <Badge variant="outline" className="gap-1 text-[10px]">
                            <Lock className="size-3" aria-hidden="true" />
                            Locked
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        {year.status !== "active" && !year.isLocked ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={pendingAction}
                            onClick={() =>
                              runQuickAction(() =>
                                activateAcademicYearAction(year.id),
                              )
                            }
                            className="h-7 px-2.5 text-xs"
                          >
                            Set Active
                          </Button>
                        ) : null}
                        {year.status !== "active" && !year.isLocked ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={pendingAction}
                            onClick={() =>
                              runQuickAction(() =>
                                lockAcademicYearAction(year.id),
                              )
                            }
                            className="h-7 gap-1 px-2.5 text-xs text-muted-foreground"
                          >
                            <Lock className="size-3" aria-hidden="true" />
                            Lock
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {tab === "policies" ? (
        <div className="space-y-component">
          <Card className="gap-0 overflow-hidden py-0">
            <div className="border-b px-4 py-3">
              <h2 className="text-sm font-semibold">Central Governance Policies</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Locked central policies cannot be overridden by any branch. Only unlocked overrideable policies allow local branch customization.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table aria-label="Central governance policies" className="w-full text-left text-sm">
                <thead className="bg-muted/60">
                  <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th scope="col" className="px-4 py-2.5">Policy</th>
                    <th scope="col" className="px-4 py-2.5">Central Rule</th>
                    <th scope="col" className="px-4 py-2.5">Branch Override</th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {snapshot.policies.map((policy) => (
                    <tr key={policy.key} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{policy.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {policy.description}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-foreground">
                        {policy.value}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {policy.isLocked || !policy.allowBranchOverride ? (
                          <Badge variant="outline" className="gap-1 text-[11px]">
                            <Lock className="size-3" aria-hidden="true" />
                            Locked centrally
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="gap-1 border-transparent bg-success/10 text-[11px] text-success"
                          >
                            <Unlock className="size-3" aria-hidden="true" />
                            Allowed
                          </Badge>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 px-2.5 text-xs"
                          onClick={() => setEditingPolicy(policy)}
                        >
                          Configure
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="gap-0 overflow-hidden py-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold">Branch Policy Overrides</h2>
                <Badge variant="secondary" className="text-[11px] tabular-nums">
                  {snapshot.overrides.length}
                </Badge>
              </div>
              <Button
                type="button"
                size="sm"
                className="h-8 px-3"
                disabled={branches.length === 0 || overrideablePolicies.length === 0}
                onClick={() => setAddingOverride(true)}
              >
                <Plus aria-hidden="true" />
                Add Branch Override
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table aria-label="Branch policy overrides" className="w-full text-left text-sm">
                <thead className="bg-muted/60">
                  <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th scope="col" className="px-4 py-2.5">Branch</th>
                    <th scope="col" className="px-4 py-2.5">Policy</th>
                    <th scope="col" className="px-4 py-2.5">Override Value</th>
                    <th scope="col" className="px-4 py-2.5">Reason</th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {snapshot.overrides.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-xs text-muted-foreground">
                        All branches currently follow the central policies.
                      </td>
                    </tr>
                  ) : (
                    snapshot.overrides.map((ovr) => (
                      <tr key={ovr.id} className="hover:bg-muted/40">
                        <td className="whitespace-nowrap px-4 py-2.5 font-medium">
                          {branchById.get(ovr.branchId)?.name ?? ovr.branchId}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-xs">
                          {policyByKey.get(ovr.policyKey)?.title ?? ovr.policyKey}
                        </td>
                        <td className="px-4 py-2.5 text-xs">{ovr.value}</td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">
                          {ovr.reason}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={pendingAction}
                            aria-label="Remove branch override"
                            onClick={() =>
                              runQuickAction(() =>
                                removeBranchPolicyOverrideAction(ovr.id),
                              )
                            }
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}

      {addingYear ? (
        <AddAcademicYearDialog
          onClose={() => setAddingYear(false)}
          onSuccess={(msg) => {
            setAddingYear(false);
            showSuccess(msg);
          }}
        />
      ) : null}

      {editingPolicy ? (
        <EditCentralPolicyDialog
          policy={editingPolicy}
          onClose={() => setEditingPolicy(null)}
          onSuccess={(msg) => {
            setEditingPolicy(null);
            showSuccess(msg);
          }}
        />
      ) : null}

      {addingOverride ? (
        <AddOverrideDialog
          branches={branches}
          policies={overrideablePolicies}
          onClose={() => setAddingOverride(false)}
          onSuccess={(msg) => {
            setAddingOverride(false);
            showSuccess(msg);
          }}
        />
      ) : null}
    </div>
  );
}
