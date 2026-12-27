"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { saveAdmissionAction } from "@/app/(dashboard)/admissions/actions";
import {
  CLASS_NAMES,
  COUNSELORS,
  DEMO_BRANCHES,
  ENQUIRY_TYPES,
  LEAD_SOURCES,
  admissionSchema,
  type AdmissionInput,
} from "@/features/admissions/schemas/admission.schema";
import type { AdmissionEnquiry } from "@/features/admissions/types/admission.types";

const selectCls =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40";

function toDefaults(enquiry: AdmissionEnquiry | null): AdmissionInput {
  if (!enquiry) {
    return {
      branch: "" as AdmissionInput["branch"],
      enquiryType: "" as AdmissionInput["enquiryType"],
      childName: "",
      parentName: "",
      phone: "",
      targetClass: "" as AdmissionInput["targetClass"],
      leadSource: "" as AdmissionInput["leadSource"],
      assignedCounselor: "" as AdmissionInput["assignedCounselor"],
    };
  }
  return {
    branch: enquiry.branch,
    enquiryType: enquiry.enquiryType,
    childName: enquiry.childName,
    parentName: enquiry.parentName,
    phone: enquiry.phone,
    targetClass: enquiry.targetClass,
    leadSource: enquiry.leadSource,
    assignedCounselor: enquiry.assignedCounselor,
  };
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  enquiry: AdmissionEnquiry | null;
}

export function AdmissionFormDialog({ open, onOpenChange, enquiry }: Props) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<AdmissionInput>({
    resolver: zodResolver(admissionSchema),
    defaultValues: toDefaults(enquiry),
  });

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && (pending || submittingRef.current)) return;
    onOpenChange(nextOpen);
  }

  function submitValues(values: AdmissionInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);
    startTransition(async () => {
      try {
        const res = await saveAdmissionAction(enquiry?.id ?? null, values);
        if (res.ok) {
          onOpenChange(false);
          return;
        }
        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            setError(
              key as FieldPath<AdmissionInput>,
              { message },
              focused ? undefined : { shouldFocus: true },
            );
            focused = true;
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not save enquiry. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{enquiry ? "Edit enquiry" : "Add enquiry"}</DialogTitle>
          <DialogDescription>
            {enquiry
              ? `Enquiry no. ${enquiry.enquiryNo} · Demo data`
              : "Enquiry number is generated automatically. Demo data."}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => {
            void handleSubmit(submitValues)(event);
          }}
          noValidate
        >
          <fieldset disabled={pending} className="min-w-0 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Branch" htmlFor="adm-branch" error={errors.branch?.message}>
                <select
                  id="adm-branch"
                  className={selectCls}
                  aria-invalid={!!errors.branch}
                  aria-describedby={errors.branch ? "adm-branch-error" : undefined}
                  {...register("branch")}
                >
                  <option value="">Select branch</option>
                  {DEMO_BRANCHES.map((branch) => (
                    <option key={branch} value={branch}>
                      {branch}
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                label="Enquiry type"
                htmlFor="adm-type"
                error={errors.enquiryType?.message}
              >
                <select
                  id="adm-type"
                  className={selectCls}
                  aria-invalid={!!errors.enquiryType}
                  aria-describedby={
                    errors.enquiryType ? "adm-type-error" : undefined
                  }
                  {...register("enquiryType")}
                >
                  <option value="">Select type</option>
                  {ENQUIRY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field
              label="Child name"
              htmlFor="adm-child-name"
              error={errors.childName?.message}
            >
              <Input
                id="adm-child-name"
                className="h-9 bg-background"
                aria-invalid={!!errors.childName}
                aria-describedby={
                  errors.childName ? "adm-child-name-error" : undefined
                }
                {...register("childName")}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Parent name"
                htmlFor="adm-parent-name"
                error={errors.parentName?.message}
              >
                <Input
                  id="adm-parent-name"
                  className="h-9 bg-background"
                  aria-invalid={!!errors.parentName}
                  aria-describedby={
                    errors.parentName ? "adm-parent-name-error" : undefined
                  }
                  {...register("parentName")}
                />
              </Field>

              <Field label="Phone" htmlFor="adm-phone" error={errors.phone?.message}>
                <Input
                  id="adm-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  className="h-9 bg-background"
                  aria-invalid={!!errors.phone}
                  aria-describedby={errors.phone ? "adm-phone-error" : undefined}
                  {...register("phone")}
                />
              </Field>

              <Field
                label="Target class"
                htmlFor="adm-target-class"
                error={errors.targetClass?.message}
              >
                <select
                  id="adm-target-class"
                  className={selectCls}
                  aria-invalid={!!errors.targetClass}
                  aria-describedby={
                    errors.targetClass ? "adm-target-class-error" : undefined
                  }
                  {...register("targetClass")}
                >
                  <option value="">Select class</option>
                  {CLASS_NAMES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                label="Lead source"
                htmlFor="adm-lead-source"
                error={errors.leadSource?.message}
              >
                <select
                  id="adm-lead-source"
                  className={selectCls}
                  aria-invalid={!!errors.leadSource}
                  aria-describedby={
                    errors.leadSource ? "adm-lead-source-error" : undefined
                  }
                  {...register("leadSource")}
                >
                  <option value="">Select source</option>
                  {LEAD_SOURCES.map((source) => (
                    <option key={source} value={source}>
                      {source}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field
              label="Assigned counselor"
              htmlFor="adm-counselor"
              error={errors.assignedCounselor?.message}
            >
              <select
                id="adm-counselor"
                className={selectCls}
                aria-invalid={!!errors.assignedCounselor}
                aria-describedby={
                  errors.assignedCounselor ? "adm-counselor-error" : undefined
                }
                {...register("assignedCounselor")}
              >
                <option value="">Select counselor</option>
                {COUNSELORS.map((counselor) => (
                  <option key={counselor} value={counselor}>
                    {counselor}
                  </option>
                ))}
              </select>
            </Field>

            {serverError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {serverError}
              </p>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={pending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending
                  ? "Saving..."
                  : enquiry
                    ? "Save changes"
                    : "Add enquiry"}
              </Button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
