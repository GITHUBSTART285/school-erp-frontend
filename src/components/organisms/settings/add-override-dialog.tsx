"use client";

import { useRef, useState, useTransition } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { upsertBranchPolicyOverrideAction } from "@/app/(dashboard)/settings/school-config/actions";
import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import { FormField } from "@/components/molecules/form-field";
import { nativeSelectClassName } from "@/lib/native-select";
import {
  branchPolicyOverrideSchema,
  type BranchPolicyOverrideInput,
} from "@/schemas/settings/school-config.schema";
import type { Branch } from "@/types/organization/organization.types";
import type {
  CentralPolicy,
  PolicyKey,
} from "@/types/settings/school-config.types";

const selectCls = nativeSelectClassName({
  variant: "field",
  disabledStyle: "default",
});

export function AddOverrideDialog({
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
