"use client";

import { useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/atoms/button";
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
} from "@/components/ui/dialog";
import { withdrawStudentAction } from "@/app/(dashboard)/students/actions";
import {
  withdrawStudentSchema,
  type WithdrawStudentInput,
} from "@/features/students/schemas/student.schema";
import type { Student } from "@/features/students/types/student.types";

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function WithdrawStudentDialog({
  open,
  onOpenChange,
  student,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: Student;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pendingValues, setPendingValues] = useState<WithdrawStudentInput | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const submittingRef = useRef(false);
  const maxDate = getTodayIsoDate();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<WithdrawStudentInput>({
    resolver: zodResolver(withdrawStudentSchema),
    defaultValues: {
      withdrawnAt: maxDate,
      withdrawalReason: "",
    },
  });

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && (pending || submittingRef.current)) return;
    onOpenChange(nextOpen);
  }

  function handleReview(values: WithdrawStudentInput) {
    setServerError(null);
    setPendingValues(values);
    setConfirming(true);
  }

  function handleConfirm() {
    if (!pendingValues || submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    startTransition(async () => {
      try {
        const res = await withdrawStudentAction(student.id, pendingValues);
        if (res.ok) {
          onOpenChange(false);
          return;
        }
        setConfirming(false);
        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            if (key === "withdrawnAt" || key === "withdrawalReason") {
              setError(
                key,
                { message },
                focused ? undefined : { shouldFocus: true },
              );
              focused = true;
            }
          }
        }
        setServerError(res.message);
      } catch {
        setConfirming(false);
        setServerError("Could not withdraw student. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Withdraw student</DialogTitle>
          <DialogDescription>
            Withdraw{" "}
            <span className="font-semibold text-foreground">{student.name}</span>{" "}
            ({student.admissionNo}). Withdrawn records stay visible and cannot be edited, promoted, or modified.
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
              <Label htmlFor="withdraw-date">Withdrawal date</Label>
              <Input
                id="withdraw-date"
                type="date"
                max={maxDate}
                className="h-9 bg-background"
                aria-invalid={!!errors.withdrawnAt}
                aria-describedby={errors.withdrawnAt ? "withdraw-date-error" : undefined}
                {...register("withdrawnAt")}
              />
              {errors.withdrawnAt?.message ? (
                <p id="withdraw-date-error" role="alert" className="text-xs text-destructive">
                  {errors.withdrawnAt.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="withdraw-reason">Reason</Label>
              <Textarea
                id="withdraw-reason"
                placeholder="Enter reason for withdrawal (5–200 characters)"
                className="min-h-20 bg-background"
                aria-invalid={!!errors.withdrawalReason}
                aria-describedby={errors.withdrawalReason ? "withdraw-reason-error" : undefined}
                {...register("withdrawalReason")}
              />
              {errors.withdrawalReason?.message ? (
                <p id="withdraw-reason-error" role="alert" className="text-xs text-destructive">
                  {errors.withdrawalReason.message}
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
              <Button type="submit" variant="destructive">
                Continue
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <fieldset disabled={pending} className="min-w-0 space-y-4">
            <div className="space-y-3 rounded-lg border bg-muted/20 p-4 text-sm">
              <p className="font-semibold text-foreground">
                Confirm withdrawal
              </p>
              <Separator />
              <dl className="space-y-2">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Student</dt>
                  <dd className="font-medium text-foreground">
                    {student.name} ({student.admissionNo})
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Date</dt>
                  <dd className="font-medium tabular-nums text-foreground">
                    {pendingValues?.withdrawnAt}
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-muted-foreground">Reason</dt>
                  <dd className="break-words rounded-md border bg-card p-2 text-xs text-foreground">
                    {pendingValues?.withdrawalReason}
                  </dd>
                </div>
              </dl>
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
                variant="destructive"
                onClick={handleConfirm}
                disabled={pending}
              >
                {pending ? "Withdrawing..." : "Confirm withdrawal"}
              </Button>
            </DialogFooter>
          </fieldset>
        )}
      </DialogContent>
    </Dialog>
  );
}
