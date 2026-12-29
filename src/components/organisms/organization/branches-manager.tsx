"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Search,
  SearchX,
  X,
} from "lucide-react";

import {
  createBranchAction,
  setBranchActiveAction,
  updateBranchAction,
} from "@/app/(dashboard)/settings/branches/actions";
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
import { OverviewStat } from "@/components/molecules/overview-stat";
import { cn } from "@/lib/utils";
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

const filterSelectCls =
  "h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-44";

const dialogSelectCls =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 disabled:cursor-not-allowed disabled:opacity-50";

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap rounded-md border-transparent px-2 py-0.5 text-[11px] font-medium",
        isActive
          ? "bg-success/10 text-success"
          : "bg-destructive/10 text-destructive",
      )}
    >
      {isActive ? "Active" : "Inactive"}
    </Badge>
  );
}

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

function BranchFormDialog({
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

function ToggleBranchStatusDialog({
  branch,
  onClose,
  onSuccess,
}: {
  branch: Branch;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const nextActive = !branch.isActive;

  function handleConfirm() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    startTransition(async () => {
      try {
        const res = await setBranchActiveAction(branch.id, {
          isActive: nextActive,
        });
        if (res.ok) {
          onSuccess(
            res.message ??
              (nextActive
                ? `Branch "${branch.name}" activated.`
                : `Branch "${branch.name}" deactivated.`),
          );
          return;
        }
        setServerError(res.message);
      } catch {
        setServerError(
          nextActive
            ? "Could not activate branch. Please try again."
            : "Could not deactivate branch. Please try again.",
        );
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent showCloseButton={!pending} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {nextActive ? "Activate Branch" : "Deactivate Branch"}
          </DialogTitle>
          <DialogDescription>
            {nextActive
              ? `Reactivate "${branch.name}" (${branch.code}). No records are deleted.`
              : `Attempt to soft-deactivate "${branch.name}" (${branch.code}). Branches are never hard-deleted.`}
          </DialogDescription>
        </DialogHeader>

        {!nextActive ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs leading-relaxed text-foreground"
          >
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <p>
              <strong>Dependency check limitation:</strong> This frontend cannot authoritatively verify active users, students, or pending transfers without the database-backed Spring Boot API. Deactivation will fail safely instead of changing branch status silently.
            </p>
          </div>
        ) : null}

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
            disabled={pending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={nextActive ? "default" : "destructive"}
            disabled={pending}
            onClick={handleConfirm}
          >
            {pending
              ? nextActive
                ? "Activating..."
                : "Checking..."
              : nextActive
                ? "Activate branch"
                : "Request deactivation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function BranchesManager({
  branches,
  regions,
  cities,
  organizationName,
  isDevMode,
}: {
  branches: Branch[];
  regions: Region[];
  cities: City[];
  organizationName: string;
  isDevMode: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedRegion, setSelectedRegion] = useState("all");
  const [selectedCity, setSelectedCity] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState<Branch | null>(null);
  const [editing, setEditing] = useState<Branch | null>(null);
  const [toggling, setToggling] = useState<Branch | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const regionById = useMemo(
    () => new Map(regions.map((r) => [r.id, r])),
    [regions],
  );
  const cityById = useMemo(
    () => new Map(cities.map((c) => [c.id, c])),
    [cities],
  );

  const filterCityOptions = useMemo(() => {
    if (selectedRegion === "all") return cities;
    return cities.filter((city) => city.regionId === selectedRegion);
  }, [cities, selectedRegion]);

  const counts = useMemo(() => {
    const active = branches.filter((b) => b.isActive).length;
    return {
      total: branches.length,
      active,
      inactive: branches.length - active,
    };
  }, [branches]);

  const filteredBranches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return branches.filter((branch) => {
      if (selectedRegion !== "all" && branch.regionId !== selectedRegion) {
        return false;
      }
      if (selectedCity !== "all" && branch.cityId !== selectedCity) {
        return false;
      }
      if (selectedStatus === "active" && !branch.isActive) return false;
      if (selectedStatus === "inactive" && branch.isActive) return false;
      if (!q) return true;
      return (
        branch.name.toLowerCase().includes(q) ||
        branch.code.toLowerCase().includes(q)
      );
    });
  }, [branches, query, selectedRegion, selectedCity, selectedStatus]);

  const hasFilters =
    query.trim() !== "" ||
    selectedRegion !== "all" ||
    selectedCity !== "all" ||
    selectedStatus !== "all";

  function clearFilters() {
    setQuery("");
    setSelectedRegion("all");
    setSelectedCity("all");
    setSelectedStatus("all");
  }

  function handleSuccess(message: string) {
    setCreating(false);
    setEditing(null);
    setToggling(null);
    setNotice(message);
    router.refresh();
  }

  return (
    <div className="space-y-component">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <OverviewStat
          label="Total Branches"
          value={counts.total}
          icon={Building2}
          iconClassName="bg-info/10 text-info ring-info/20"
        />
        <OverviewStat
          label="Active Branches"
          value={counts.active}
          icon={Power}
          iconClassName="bg-success/10 text-success ring-success/20"
        />
        <OverviewStat
          label="Inactive Branches"
          value={counts.inactive}
          icon={PowerOff}
          iconClassName="bg-destructive/10 text-destructive ring-destructive/20"
        />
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

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Organization Branches
            </h2>
            <Badge
              variant="secondary"
              className="rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums"
            >
              {filteredBranches.length}{" "}
              {filteredBranches.length === 1 ? "branch" : "branches"}
            </Badge>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={() => {
              setNotice(null);
              setCreating(true);
            }}
            className="h-9 self-start px-3.5 sm:self-auto"
          >
            <Plus aria-hidden="true" />
            Add Branch
          </Button>
        </div>

        <div className="flex flex-col gap-2.5 border-b bg-muted/30 px-4 py-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search branch name or code..."
              aria-label="Search branches"
              className={cn("h-9 bg-card pl-9", query ? "pr-8" : "pr-3")}
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedRegion}
              onChange={(event) => {
                const nextRegion = event.target.value;
                setSelectedRegion(nextRegion);
                if (
                  nextRegion !== "all" &&
                  selectedCity !== "all" &&
                  cityById.get(selectedCity)?.regionId !== nextRegion
                ) {
                  setSelectedCity("all");
                }
              }}
              aria-label="Filter by region"
              className={filterSelectCls}
            >
              <option value="all">All regions</option>
              {regions.map((region) => (
                <option key={region.id} value={region.id}>
                  {region.name}
                </option>
              ))}
            </select>

            <select
              value={selectedCity}
              onChange={(event) => setSelectedCity(event.target.value)}
              aria-label="Filter by city"
              className={filterSelectCls}
            >
              <option value="all">All cities</option>
              {filterCityOptions.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}
                </option>
              ))}
            </select>

            <select
              value={selectedStatus}
              onChange={(event) =>
                setSelectedStatus(
                  event.target.value as "all" | "active" | "inactive",
                )
              }
              aria-label="Filter by status"
              className={filterSelectCls}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            {hasFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-9 shrink-0 text-muted-foreground hover:text-foreground"
              >
                Clear
              </Button>
            ) : null}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table
            aria-label="Organization branches list"
            className="w-full text-left text-sm"
          >
            <thead className="bg-muted/60">
              <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {[
                  "Branch Name",
                  "Branch Code",
                  "City",
                  "Region",
                  "Status",
                ].map((header) => (
                  <th
                    key={header}
                    scope="col"
                    className="whitespace-nowrap px-4 py-2.5"
                  >
                    {header}
                  </th>
                ))}
                <th
                  scope="col"
                  className="whitespace-nowrap px-4 py-2.5 text-right"
                >
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredBranches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center">
                    <div className="mx-auto flex max-w-xs flex-col items-center gap-2.5">
                      <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
                        {hasFilters ? (
                          <SearchX className="size-5" aria-hidden="true" />
                        ) : (
                          <Building2 className="size-5" aria-hidden="true" />
                        )}
                      </span>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">
                          {hasFilters
                            ? "No matching branches"
                            : "No branches yet"}
                        </p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {hasFilters
                            ? "No branches match your current search or filter selection."
                            : isDevMode
                              ? "Use Add Branch above to create branches for your organization."
                              : "Branch records will appear here once connected to the backend."}
                        </p>
                      </div>
                      {hasFilters ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={clearFilters}
                          className="mt-1 h-9 px-4"
                        >
                          Clear filters
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredBranches.map((branch) => {
                  const regionName =
                    regionById.get(branch.regionId)?.name ?? branch.regionId;
                  const cityName =
                    cityById.get(branch.cityId)?.name ?? branch.cityId;

                  return (
                    <tr
                      key={branch.id}
                      className="transition-colors hover:bg-muted/40"
                    >
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-foreground">
                        {branch.name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                          {branch.code}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {cityName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {regionName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <StatusBadge isActive={branch.isActive} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setViewing(branch)}
                            aria-label={`View ${branch.name}`}
                            title="View branch details"
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <Eye aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setEditing(branch)}
                            aria-label={`Edit ${branch.name}`}
                            title="Edit branch"
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <Pencil aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setToggling(branch)}
                            aria-label={
                              branch.isActive
                                ? `Deactivate ${branch.name}`
                                : `Activate ${branch.name}`
                            }
                            title={
                              branch.isActive
                                ? "Deactivate branch"
                                : "Activate branch"
                            }
                            className={cn(
                              branch.isActive
                                ? "text-muted-foreground hover:text-destructive"
                                : "text-muted-foreground hover:text-success",
                            )}
                          >
                            {branch.isActive ? (
                              <PowerOff aria-hidden="true" />
                            ) : (
                              <Power aria-hidden="true" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {creating ? (
        <BranchFormDialog
          mode="create"
          regions={regions}
          cities={cities}
          onClose={() => setCreating(false)}
          onSuccess={handleSuccess}
        />
      ) : null}

      {editing ? (
        <BranchFormDialog
          mode="edit"
          branch={editing}
          regions={regions}
          cities={cities}
          onClose={() => setEditing(null)}
          onSuccess={handleSuccess}
        />
      ) : null}

      {viewing ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setViewing(null);
          }}
        >
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <span>{viewing.name}</span>
                <StatusBadge isActive={viewing.isActive} />
              </DialogTitle>
              <DialogDescription>
                {organizationName ? `${organizationName} · ` : ""}Code:{" "}
                {viewing.code}
              </DialogDescription>
            </DialogHeader>
            <Separator />
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Branch ID</dt>
                <dd className="break-all text-right font-mono text-xs font-medium text-foreground">
                  {viewing.id}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Organization ID</dt>
                <dd className="break-all text-right font-mono text-xs font-medium text-foreground">
                  {viewing.organizationId}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Region</dt>
                <dd className="text-right font-medium text-foreground">
                  {regionById.get(viewing.regionId)?.name ?? viewing.regionId}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">City</dt>
                <dd className="text-right font-medium text-foreground">
                  {cityById.get(viewing.cityId)?.name ?? viewing.cityId}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Address</dt>
                <dd className="text-right font-medium text-foreground">
                  {[
                    viewing.address?.line1,
                    viewing.address?.line2,
                    viewing.address?.postalCode,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Not set"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="tabular-nums font-medium text-foreground">
                  {viewing.contact?.phone || "Not set"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="break-all text-right font-medium text-foreground">
                  {viewing.contact?.email || "Not set"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Created</dt>
                <dd className="tabular-nums font-medium text-foreground">
                  {formatTimestamp(viewing.createdAt)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Updated</dt>
                <dd className="tabular-nums font-medium text-foreground">
                  {formatTimestamp(viewing.updatedAt)}
                </dd>
              </div>
            </dl>
          </DialogContent>
        </Dialog>
      ) : null}

      {toggling ? (
        <ToggleBranchStatusDialog
          branch={toggling}
          onClose={() => setToggling(null)}
          onSuccess={handleSuccess}
        />
      ) : null}
    </div>
  );
}
