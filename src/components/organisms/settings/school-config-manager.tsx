"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
  createAcademicYearAction,
  lockAcademicYearAction,
  removeBranchPolicyOverrideAction,
  updateCentralPolicyAction,
  updateCentralSettingsAction,
  upsertBranchPolicyOverrideAction,
} from "@/app/(dashboard)/settings/school-config/actions";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import { Separator } from "@/components/atoms/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import { FormField } from "@/components/molecules/form-field";
import {
  DATE_FORMATS,
  EDUCATION_BOARDS,
  WEEK_START_DAYS,
  academicYearSchema,
  branchPolicyOverrideSchema,
  centralSchoolSettingsSchema,
  updateCentralPolicySchema,
  type AcademicYearInput,
  type BranchPolicyOverrideInput,
  type CentralSchoolSettingsInput,
  type UpdateCentralPolicyInput,
} from "@/schemas/settings/school-config.schema";
import { cn } from "@/lib/utils";
import type { Branch } from "@/types/organization/organization.types";
import type {
  CentralPolicy,
  PolicyKey,
  SchoolConfigSnapshot,
} from "@/types/settings/school-config.types";

type TabId = "settings" | "years" | "policies";

const selectCls =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";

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

function CentralDefaultsPanel({
  settings,
  onSuccess,
}: {
  settings: SchoolConfigSnapshot["settings"];
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CentralSchoolSettingsInput>({
    resolver: zodResolver(centralSchoolSettingsSchema),
    defaultValues: {
      educationBoard: settings.educationBoard,
      dateFormat: settings.dateFormat,
      weekStartDay: settings.weekStartDay,
      attendanceCutOffTime: settings.attendanceCutOffTime,
    },
  });

  function submitValues(values: CentralSchoolSettingsInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);
    startTransition(async () => {
      try {
        const res = await updateCentralSettingsAction(values);
        if (res.ok) {
          onSuccess(res.message);
          return;
        }
        if (res.fieldErrors) {
          for (const [k, msg] of Object.entries(res.fieldErrors)) {
            setError(k as FieldPath<CentralSchoolSettingsInput>, { message: msg });
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not save settings. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="border-b px-5 py-3.5">
        <h2 className="text-sm font-semibold">Central School Defaults</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Timezone ({settings.timezone}) and currency ({settings.currency}) are fixed centrally for India operations.
        </p>
      </div>
      <form
        onSubmit={(event) => {
          void handleSubmit(submitValues)(event);
        }}
        noValidate
        className="p-5"
      >
        <fieldset disabled={pending} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Default Education Board"
              htmlFor="cfg-board"
              error={errors.educationBoard?.message}
            >
              <select id="cfg-board" className={selectCls} {...register("educationBoard")}>
                {EDUCATION_BOARDS.map((board) => (
                  <option key={board} value={board}>
                    {board}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="Date Format"
              htmlFor="cfg-date-format"
              error={errors.dateFormat?.message}
            >
              <select id="cfg-date-format" className={selectCls} {...register("dateFormat")}>
                {DATE_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="Week Start Day"
              htmlFor="cfg-week-start"
              error={errors.weekStartDay?.message}
            >
              <select id="cfg-week-start" className={selectCls} {...register("weekStartDay")}>
                {WEEK_START_DAYS.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="Attendance Cut-Off Time (24h)"
              htmlFor="cfg-cutoff"
              error={errors.attendanceCutOffTime?.message}
            >
              <Input
                id="cfg-cutoff"
                type="time"
                className="h-9 bg-background tabular-nums"
                {...register("attendanceCutOffTime")}
              />
            </FormField>
          </div>

          {serverError ? (
            <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <Separator />

          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : "Save Central Defaults"}
            </Button>
          </div>
        </fieldset>
      </form>
    </Card>
  );
}

function AddAcademicYearDialog({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<AcademicYearInput>({
    resolver: zodResolver(academicYearSchema),
    defaultValues: { label: "", startDate: "", endDate: "" },
  });

  function submitValues(values: AcademicYearInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);
    startTransition(async () => {
      try {
        const res = await createAcademicYearAction(values);
        if (res.ok) {
          onSuccess(res.message);
          return;
        }
        if (res.fieldErrors) {
          for (const [k, msg] of Object.entries(res.fieldErrors)) {
            setError(k as FieldPath<AcademicYearInput>, { message: msg });
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not create academic year.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent showCloseButton={!pending} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Academic Year</DialogTitle>
          <DialogDescription>
            New academic years are created as upcoming until activated.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { void handleSubmit(submitValues)(e); }} noValidate>
          <fieldset disabled={pending} className="space-y-4">
            <FormField label="Label (YYYY-YY)" htmlFor="ay-label" error={errors.label?.message}>
              <Input id="ay-label" placeholder="e.g. 2027-28" className="h-9 bg-background" {...register("label")} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Start Date" htmlFor="ay-start" error={errors.startDate?.message}>
                <Input id="ay-start" type="date" className="h-9 bg-background" {...register("startDate")} />
              </FormField>
              <FormField label="End Date" htmlFor="ay-end" error={errors.endDate?.message}>
                <Input id="ay-end" type="date" className="h-9 bg-background" {...register("endDate")} />
              </FormField>
            </div>
            {serverError ? (
              <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {serverError}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={pending}>{pending ? "Creating..." : "Create Year"}</Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditCentralPolicyDialog({
  policy,
  onClose,
  onSuccess,
}: {
  policy: CentralPolicy;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UpdateCentralPolicyInput>({
    resolver: zodResolver(updateCentralPolicySchema),
    defaultValues: {
      key: policy.key,
      value: policy.value,
      isLocked: policy.isLocked,
    },
  });

  function submitValues(values: UpdateCentralPolicyInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);
    startTransition(async () => {
      try {
        const res = await updateCentralPolicyAction(values);
        if (res.ok) {
          onSuccess(res.message);
          return;
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not update policy.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent showCloseButton={!pending} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{policy.title}</DialogTitle>
          <DialogDescription>{policy.description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { void handleSubmit(submitValues)(e); }} noValidate>
          <fieldset disabled={pending} className="space-y-4">
            <FormField label="Central Policy Value" htmlFor="pol-value" error={errors.value?.message}>
              <Input id="pol-value" className="h-9 bg-background" {...register("value")} />
            </FormField>
            <label className="flex items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                className="mt-1 size-4 accent-primary"
                disabled={!policy.allowBranchOverride}
                {...register("isLocked")}
              />
              <span>
                <span className="font-medium">Lock centrally</span>
                <span className="block text-xs text-muted-foreground">
                  {policy.allowBranchOverride
                    ? "Prevent branches from creating overrides for this policy."
                    : "Mandatory governance rule: cannot be unlocked."}
                </span>
              </span>
            </label>
            {serverError ? (
              <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {serverError}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save Policy"}</Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AddOverrideDialog({
  branches,
  policies,
  onClose,
  onSuccess,
}: {
  branches: Branch[];
  policies: CentralPolicy[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<BranchPolicyOverrideInput>({
    resolver: zodResolver(branchPolicyOverrideSchema),
    defaultValues: {
      branchId: branches[0]?.id ?? "",
      policyKey: (policies[0]?.key ?? "holidays") as PolicyKey,
      value: "",
      reason: "",
    },
  });

  function submitValues(values: BranchPolicyOverrideInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);
    startTransition(async () => {
      try {
        const res = await upsertBranchPolicyOverrideAction(values);
        if (res.ok) {
          onSuccess(res.message);
          return;
        }
        if (res.fieldErrors) {
          for (const [k, msg] of Object.entries(res.fieldErrors)) {
            setError(k as FieldPath<BranchPolicyOverrideInput>, { message: msg });
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not save branch override.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent showCloseButton={!pending} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Branch Policy Override</DialogTitle>
          <DialogDescription>
            Applies only to unlocked overrideable policies within your organization.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { void handleSubmit(submitValues)(e); }} noValidate>
          <fieldset disabled={pending} className="space-y-4">
            <FormField label="Branch" htmlFor="ovr-branch" error={errors.branchId?.message}>
              <select id="ovr-branch" className={selectCls} {...register("branchId")}>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name} ({branch.code})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Policy" htmlFor="ovr-policy" error={errors.policyKey?.message}>
              <select id="ovr-policy" className={selectCls} {...register("policyKey")}>
                {policies.map((policy) => (
                  <option key={policy.key} value={policy.key}>
                    {policy.title}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Override Value" htmlFor="ovr-value" error={errors.value?.message}>
              <Input id="ovr-value" className="h-9 bg-background" placeholder="Branch-specific policy value" {...register("value")} />
            </FormField>
            <FormField label="Reason" htmlFor="ovr-reason" error={errors.reason?.message}>
              <Input id="ovr-reason" className="h-9 bg-background" placeholder="Why this branch differs" {...register("reason")} />
            </FormField>
            {serverError ? (
              <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {serverError}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save Override"}</Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
