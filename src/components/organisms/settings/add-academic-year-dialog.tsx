"use client";

import { useRef, useState, useTransition } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { createAcademicYearAction } from "@/app/(dashboard)/settings/school-config/actions";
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
  academicYearSchema,
  type AcademicYearInput,
} from "@/schemas/settings/school-config.schema";

export function AddAcademicYearDialog({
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
