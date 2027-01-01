"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  createBranchAction,
  updateBranchAction,
} from "@/app/(dashboard)/settings/branches/actions";
import { Button } from "@/components/atoms/button";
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
import { nativeSelectClassName } from "@/lib/native-select";
import {
  createBranchSchema,
  updateBranchSchema,
  type CreateBranchInput,
} from "@/schemas/organization/branch.schema";
import type {
  Branch,
  City,
  Region,
} from "@/types/organization/organization.types";

type BranchFormValues = {
  name: string;
  code: string;
  regionId: string;
  cityId: string;
  address?: {
    line1?: string;
    line2?: string;
    postalCode?: string;
  };
  contact?: {
    phone?: string;
    email?: string;
  };
};

const dialogSelectCls = nativeSelectClassName({
  variant: "field",
  invalid: "full",
  disabledStyle: "default",
});

function normalizeFormPayload(values: BranchFormValues) {
  const line1 = values.address?.line1?.trim() ?? "";
  const line2 = values.address?.line2?.trim() ?? "";
  const postalCode = values.address?.postalCode?.trim() ?? "";
  const phone = values.contact?.phone?.trim() ?? "";
  const email = values.contact?.email?.trim() ?? "";

  const address =
    line1 || line2 || postalCode
      ? {
          line1: line1 || undefined,
          line2: line2 || undefined,
          postalCode: postalCode || undefined,
        }
      : undefined;

  const contact =
    phone || email
      ? {
          phone: phone || undefined,
          email: email || undefined,
        }
      : undefined;

  return {
    name: values.name,
    code: values.code,
    regionId: values.regionId,
    cityId: values.cityId,
    address,
    contact,
  };
}

export function BranchFormDialog({
  mode,
  branch,
  regions,
  cities,
  onClose,
  onSuccess,
}: {
  mode: "create" | "edit";
  branch?: Branch;
  regions: readonly Region[];
  cities: readonly City[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const schema = mode === "create" ? createBranchSchema : updateBranchSchema;

  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<BranchFormValues, unknown, CreateBranchInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: branch?.name ?? "",
      code: branch?.code ?? "",
      regionId: branch?.regionId ?? regions[0]?.id ?? "",
      cityId: branch?.cityId ?? "",
      address: {
        line1: branch?.address?.line1 ?? "",
        line2: branch?.address?.line2 ?? "",
        postalCode: branch?.address?.postalCode ?? "",
      },
      contact: {
        phone: branch?.contact?.phone ?? "",
        email: branch?.contact?.email ?? "",
      },
    },
  });

  const watchedRegionId = useWatch({ control, name: "regionId" });
  const watchedCityId = useWatch({ control, name: "cityId" });
  const filteredCities = useMemo(
    () => cities.filter((city) => city.regionId === watchedRegionId),
    [cities, watchedRegionId],
  );

  const regionField = register("regionId");

  function handleRegionChange(nextRegionId: string) {
    const validCity = cities.some(
      (city) => city.id === watchedCityId && city.regionId === nextRegionId,
    );
    if (!validCity) {
      setValue("cityId", "", { shouldValidate: false });
    }
  }

  function submitValues(values: CreateBranchInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    const payload = normalizeFormPayload(values);

    startTransition(async () => {
      try {
        const res =
          mode === "create"
            ? await createBranchAction(payload)
            : await updateBranchAction(branch!.id, payload);

        if (res.ok) {
          onSuccess(
            res.message ??
              (mode === "create"
                ? `Branch "${res.data.name}" created.`
                : `Branch "${res.data.name}" updated.`),
          );
          return;
        }

        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            setError(
              key as FieldPath<BranchFormValues>,
              { message },
              focused ? undefined : { shouldFocus: true },
            );
            focused = true;
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not save branch. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  const noRegions = regions.length === 0;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent
        showCloseButton={!pending}
        className="max-h-[90vh] overflow-y-auto sm:max-w-xl"
      >
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Create Branch" : "Edit Branch"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Add a new school branch to your organization. Branch ID and organization ownership are assigned automatically."
              : "Update editable branch details. Branch ID, organization ownership, and creation timestamp cannot be modified."}
          </DialogDescription>
        </DialogHeader>

        {mode === "edit" && branch ? (
          <div className="grid gap-2 rounded-lg border bg-muted/30 px-3 py-2.5 text-xs sm:grid-cols-2">
            <div>
              <span className="text-muted-foreground">Branch ID (immutable)</span>
              <p className="mt-0.5 break-all font-mono font-medium text-foreground">
                {branch.id}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">
                Organization ID (immutable)
              </span>
              <p className="mt-0.5 break-all font-mono font-medium text-foreground">
                {branch.organizationId}
              </p>
            </div>
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            void handleSubmit(submitValues)(event);
          }}
          noValidate
        >
          <fieldset
            disabled={pending || noRegions}
            className="min-w-0 space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Branch Name"
                htmlFor="branch-name"
                error={errors.name?.message}
              >
                <Input
                  id="branch-name"
                  className="h-9 bg-background"
                  placeholder="e.g. West Campus"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "branch-name-error" : undefined}
                  {...register("name")}
                />
              </FormField>

              <FormField
                label="Branch Code"
                htmlFor="branch-code"
                error={errors.code?.message}
              >
                <Input
                  id="branch-code"
                  className="h-9 bg-background font-mono uppercase"
                  placeholder="e.g. WEST-01"
                  aria-invalid={!!errors.code}
                  aria-describedby={
                    errors.code ? "branch-code-error" : "branch-code-hint"
                  }
                  {...register("code")}
                />
              </FormField>

              <FormField
                label="Region"
                htmlFor="branch-region"
                error={errors.regionId?.message}
              >
                <select
                  id="branch-region"
                  className={dialogSelectCls}
                  aria-invalid={!!errors.regionId}
                  aria-describedby={
                    errors.regionId ? "branch-region-error" : undefined
                  }
                  {...regionField}
                  onChange={(event) => {
                    regionField.onChange(event);
                    handleRegionChange(event.target.value);
                  }}
                >
                  {noRegions ? (
                    <option value="">No regions available</option>
                  ) : (
                    <>
                      <option value="">Select region</option>
                      {regions.map((region) => (
                        <option key={region.id} value={region.id}>
                          {region.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </FormField>

              <FormField
                label="City"
                htmlFor="branch-city"
                error={errors.cityId?.message}
              >
                <select
                  id="branch-city"
                  className={dialogSelectCls}
                  disabled={!watchedRegionId || filteredCities.length === 0}
                  aria-invalid={!!errors.cityId}
                  aria-describedby={
                    errors.cityId ? "branch-city-error" : undefined
                  }
                  {...register("cityId")}
                >
                  <option value="">
                    {!watchedRegionId
                      ? "Select region first"
                      : filteredCities.length === 0
                        ? "No cities in region"
                        : "Select city"}
                  </option>
                  {filteredCities.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <p id="branch-code-hint" className="text-[11px] text-muted-foreground">
              Codes are normalized automatically to uppercase with hyphens and must be unique within your organization.
            </p>

            <Separator />

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Address (Optional)
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <FormField
                    label="Address Line 1"
                    htmlFor="branch-address-line1"
                    error={errors.address?.line1?.message}
                  >
                    <Input
                      id="branch-address-line1"
                      className="h-9 bg-background"
                      placeholder="Street / campus road"
                      aria-invalid={!!errors.address?.line1}
                      {...register("address.line1")}
                    />
                  </FormField>
                </div>

                <FormField
                  label="Address Line 2"
                  htmlFor="branch-address-line2"
                  error={errors.address?.line2?.message}
                >
                  <Input
                    id="branch-address-line2"
                    className="h-9 bg-background"
                    placeholder="Area / landmark"
                    aria-invalid={!!errors.address?.line2}
                    {...register("address.line2")}
                  />
                </FormField>

                <FormField
                  label="Postal Code"
                  htmlFor="branch-postal-code"
                  error={errors.address?.postalCode?.message}
                >
                  <Input
                    id="branch-postal-code"
                    inputMode="numeric"
                    maxLength={6}
                    className="h-9 bg-background tabular-nums"
                    placeholder="6-digit PIN"
                    aria-invalid={!!errors.address?.postalCode}
                    {...register("address.postalCode")}
                  />
                </FormField>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Contact (Optional)
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Phone Number"
                  htmlFor="branch-contact-phone"
                  error={errors.contact?.phone?.message}
                >
                  <Input
                    id="branch-contact-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    className="h-9 bg-background tabular-nums"
                    placeholder="10-digit mobile"
                    aria-invalid={!!errors.contact?.phone}
                    {...register("contact.phone")}
                  />
                </FormField>

                <FormField
                  label="Email Address"
                  htmlFor="branch-contact-email"
                  error={errors.contact?.email?.message}
                >
                  <Input
                    id="branch-contact-email"
                    type="email"
                    className="h-9 bg-background"
                    placeholder="branch@school.com"
                    aria-invalid={!!errors.contact?.email}
                    {...register("contact.email")}
                  />
                </FormField>
              </div>
            </div>

            {serverError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {serverError}
              </p>
            ) : null}

            <DialogFooter className="mt-2">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending || noRegions}>
                {pending
                  ? mode === "create"
                    ? "Creating..."
                    : "Saving..."
                  : mode === "create"
                    ? "Create branch"
                    : "Save changes"}
              </Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
