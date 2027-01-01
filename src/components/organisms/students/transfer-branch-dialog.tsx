"use client";

import { useRef, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/atoms/button";
import { Checkbox } from "@/components/atoms/checkbox";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { Separator } from "@/components/atoms/separator";
import { Textarea } from "@/components/atoms/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import { transferStudentBranchAction } from "@/app/(dashboard)/students/actions";
import { nativeSelectClassName } from "@/lib/native-select";
import {
  DEMO_BRANCHES,
  getTodayIsoDate,
  transferBranchSchema,
  type TransferBranchInput,
} from "@/schemas/students/student.schema";
import type { Student, StudentBranch } from "@/types/students/student.types";

const selectCls = nativeSelectClassName({
  variant: "field",
  invalid: "light",
});

const transferBranchFormSchema = transferBranchSchema.extend({
  clearance: z.object({
    fees: z
      .boolean()
      .pipe(z.literal(true, { message: "Confirm Fees clearance." })),
    library: z
      .boolean()
      .pipe(z.literal(true, { message: "Confirm Library clearance." })),
    inventory: z
      .boolean()
      .pipe(z.literal(true, { message: "Confirm Inventory clearance." })),
  }),
});

type TransferBranchFormValues = z.input<typeof transferBranchFormSchema>;

const TRANSFER_FIELD_KEYS = [
  "targetBranch",
  "transferredAt",
  "reason",
  "clearance.fees",
  "clearance.library",
  "clearance.inventory",
] as const;

type TransferFieldKey = (typeof TRANSFER_FIELD_KEYS)[number];
const TRANSFER_FIELD_KEY_SET = new Set<string>(TRANSFER_FIELD_KEYS);

export function TransferBranchDialog({
  open,
  onOpenChange,
  student,
  targetBranches,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: Student;
  targetBranches?: readonly StudentBranch[];
}) {
  const currentBranch: StudentBranch = student.branch ?? DEMO_BRANCHES[0];
  const availableTargets =
    targetBranches !== undefined
      ? targetBranches.filter((b) => b !== currentBranch)
      : DEMO_BRANCHES.filter((b) => b !== currentBranch);
  const maxDate = getTodayIsoDate();

  const [confirming, setConfirming] = useState(false);
  const [pendingValues, setPendingValues] = useState<TransferBranchInput | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const submittingRef = useRef(false);

  const {
    control,
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<TransferBranchFormValues, unknown, TransferBranchInput>({
    resolver: zodResolver(transferBranchFormSchema),
    defaultValues: {
      targetBranch: availableTargets[0] ?? DEMO_BRANCHES[0],
      transferredAt: maxDate,
      reason: "",
      clearance: {
        fees: false,
        library: false,
        inventory: false,
      },
    },
  });

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && (pending || submittingRef.current)) return;
    onOpenChange(nextOpen);
  }

  function handleReview(values: TransferBranchInput) {
    setServerError(null);
    if (values.targetBranch === currentBranch) {
      setError("targetBranch", {
        message: "Target branch must be different from the current branch.",
      });
      return;
    }
    setPendingValues(values);
    setConfirming(true);
  }

  function handleConfirm() {
    if (!pendingValues || submittingRef.current) return;
    submittingRef.current = true;
    clearErrors();
    setServerError(null);

    startTransition(async () => {
      try {
        const res = await transferStudentBranchAction(student.id, pendingValues);
        if (res.ok) {
          onOpenChange(false);
          return;
        }
        setConfirming(false);
        if (res.fieldErrors && typeof res.fieldErrors === "object" && !Array.isArray(res.fieldErrors)) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            if (!TRANSFER_FIELD_KEY_SET.has(key)) continue;
            if (typeof message !== "string" || message.trim().length === 0) continue;
            setError(
              key as TransferFieldKey,
              { type: "server", message },
              focused ? undefined : { shouldFocus: true },
            );
            focused = true;
          }
        }
        setServerError(res.message);
      } catch {
        setConfirming(false);
        setServerError("Could not transfer student. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  const targetBranchField = register("targetBranch", {
    onChange: () => clearErrors("targetBranch"),
  });
  const transferredAtField = register("transferredAt", {
    onChange: () => clearErrors("transferredAt"),
  });
  const reasonField = register("reason", {
    onChange: () => clearErrors("reason"),
  });

  const clearanceItems = [
    {
      name: "clearance.fees",
      id: "clearance-fees",
      label: "Fees",
      error: errors.clearance?.fees?.message,
    },
    {
      name: "clearance.library",
      id: "clearance-library",
      label: "Library",
      error: errors.clearance?.library?.message,
    },
    {
      name: "clearance.inventory",
      id: "clearance-inventory",
      label: "Inventory",
      error: errors.clearance?.inventory?.message,
    },
  ] as const;

  const hasClearanceErrors = clearanceItems.some((item) => Boolean(item.error));

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Transfer branch</DialogTitle>
          <DialogDescription>
            Transfer{" "}
            <span className="font-semibold text-foreground">{student.name}</span>{" "}
            ({student.admissionNo}) from {currentBranch}. A new roll number will be assigned in the target branch.
          </DialogDescription>
        </DialogHeader>

        {!confirming ? (
          <form
            onSubmit={(event) => {
              void handleSubmit(handleReview)(event);
            }}
            noValidate
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="transfer-target-branch">Target branch</Label>
              <select
                id="transfer-target-branch"
                className={selectCls}
                aria-invalid={!!errors.targetBranch}
                aria-describedby={
                  errors.targetBranch ? "transfer-target-branch-error" : undefined
                }
                {...targetBranchField}
              >
                {availableTargets.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              {errors.targetBranch?.message ? (
                <p
                  id="transfer-target-branch-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {errors.targetBranch.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="transfer-date">Transfer date</Label>
              <Input
                id="transfer-date"
                type="date"
                max={maxDate}
                className="h-9 bg-background"
                aria-invalid={!!errors.transferredAt}
                aria-describedby={
                  errors.transferredAt ? "transfer-date-error" : undefined
                }
                {...transferredAtField}
              />
              {errors.transferredAt?.message ? (
                <p
                  id="transfer-date-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {errors.transferredAt.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="transfer-reason">Reason</Label>
              <Textarea
                id="transfer-reason"
                placeholder="Enter reason for transfer (5–200 characters)"
                className="min-h-20 bg-background"
                aria-invalid={!!errors.reason}
                aria-describedby={errors.reason ? "transfer-reason-error" : undefined}
                {...reasonField}
              />
              {errors.reason?.message ? (
                <p
                  id="transfer-reason-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {errors.reason.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-2.5 rounded-lg border bg-muted/20 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Clearance
                </p>
                <span className="text-[11px] text-muted-foreground">
                  Demo: confirmed manually
                </span>
              </div>

              {clearanceItems.map((item) => (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <Controller
                      control={control}
                      name={item.name}
                      render={({ field }) => (
                        <Checkbox
                          id={item.id}
                          checked={field.value === true}
                          aria-invalid={!!item.error}
                          aria-describedby={
                            item.error ? `${item.id}-error` : undefined
                          }
                          onCheckedChange={(value) => {
                            clearErrors(item.name);
                            field.onChange(value === true);
                          }}
                        />
                      )}
                    />
                    <Label htmlFor={item.id} className="cursor-pointer font-normal">
                      {item.label}
                    </Label>
                  </div>
                  {item.error ? (
                    <p
                      id={`${item.id}-error`}
                      role="alert"
                      className="pl-6 text-xs text-destructive"
                    >
                      {item.error}
                    </p>
                  ) : null}
                </div>
              ))}

              {hasClearanceErrors ? (
                <p className="text-xs text-destructive">
                  All clearance items (Fees, Library, Inventory) must be confirmed.
                </p>
              ) : null}
            </div>

            {serverError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {serverError}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Continue</Button>
            </DialogFooter>
          </form>
        ) : (
          <fieldset disabled={pending} className="min-w-0 space-y-4">
            <div className="space-y-3 rounded-lg border bg-muted/20 p-4 text-sm">
              <p className="font-semibold text-foreground">Confirm transfer</p>
              <Separator />
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-foreground">{currentBranch}</span>
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="font-medium text-foreground">
                  {pendingValues?.targetBranch}
                </span>
              </div>
              <dl className="space-y-1.5">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Student</dt>
                  <dd className="font-medium text-foreground">
                    {student.name} ({student.admissionNo})
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Previous Roll No</dt>
                  <dd className="font-medium tabular-nums text-foreground">
                    {student.rollNumber}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Transfer date</dt>
                  <dd className="font-medium tabular-nums text-foreground">
                    {pendingValues?.transferredAt}
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-muted-foreground">Reason</dt>
                  <dd className="break-words rounded-md border bg-card p-2 text-xs text-foreground">
                    {pendingValues?.reason}
                  </dd>
                </div>
              </dl>
              <p className="text-xs text-muted-foreground">
                Admission number, guardians, documents, and category stay unchanged.
              </p>
            </div>

            {serverError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {serverError}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirming(false)}
                disabled={pending}
              >
                Back
              </Button>
              <Button
                type="button"
                onClick={handleConfirm}
                disabled={pending}
              >
                {pending ? "Transferring..." : "Confirm transfer"}
              </Button>
            </DialogFooter>
          </fieldset>
        )}
      </DialogContent>
    </Dialog>
  );
}
