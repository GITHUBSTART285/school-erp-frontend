"use client";

import { useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { updateCentralPolicyAction } from "@/app/(dashboard)/settings/school-config/actions";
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
import {
  updateCentralPolicySchema,
  type UpdateCentralPolicyInput,
} from "@/schemas/settings/school-config.schema";
import type { CentralPolicy } from "@/types/settings/school-config.types";

export function EditCentralPolicyDialog({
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
