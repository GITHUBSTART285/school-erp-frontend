"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2,
  CheckCircle2,
  Globe,
  MapPin,
  Pencil,
  Plus,
  X,
} from "lucide-react";

import {
  createCityAction,
  createRegionAction,
  updateCityAction,
  updateRegionAction,
} from "@/app/(dashboard)/settings/regions/actions";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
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
import { OverviewStat } from "@/components/molecules/overview-stat";
import {
  createCitySchema,
  createRegionSchema,
  updateCitySchema,
  updateRegionSchema,
  type CreateCityInput,
  type CreateRegionInput,
} from "@/schemas/organization/organization.schema";
import type {
  Branch,
  City,
  Region,
} from "@/types/organization/organization.types";

const selectCls =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50";

function RegionFormDialog({
  mode,
  region,
  onClose,
  onSuccess,
}: {
  mode: "create" | "edit";
  region?: Region;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const schema = mode === "create" ? createRegionSchema : updateRegionSchema;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<{ name: string; code: string }, unknown, CreateRegionInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: region?.name ?? "",
      code: region?.code ?? "",
    },
  });

  function submitValues(values: CreateRegionInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    startTransition(async () => {
      try {
        const res =
          mode === "create"
            ? await createRegionAction(values)
            : await updateRegionAction(region!.id, values);

        if (res.ok) {
          onSuccess(res.message ?? `Region "${res.data.name}" saved.`);
          return;
        }
        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            setError(
              key as FieldPath<{ name: string; code: string }>,
              { message },
              focused ? undefined : { shouldFocus: true },
            );
            focused = true;
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not save region. Please try again.");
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
            {mode === "create" ? "Add Region" : "Edit Region"}
          </DialogTitle>
          <DialogDescription>
            Codes are normalized to uppercase with hyphens and must be unique within your organization.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            void handleSubmit(submitValues)(event);
          }}
          noValidate
        >
          <fieldset disabled={pending} className="space-y-4">
            <FormField
              label="Region Name"
              htmlFor="region-name"
              error={errors.name?.message}
            >
              <Input
                id="region-name"
                className="h-9 bg-background"
                placeholder="e.g. West Region"
                aria-invalid={!!errors.name}
                {...register("name")}
              />
            </FormField>

            <FormField
              label="Region Code"
              htmlFor="region-code"
              error={errors.code?.message}
            >
              <Input
                id="region-code"
                className="h-9 bg-background font-mono uppercase"
                placeholder="e.g. WEST"
                aria-invalid={!!errors.code}
                {...register("code")}
              />
            </FormField>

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
              <Button type="submit" disabled={pending}>
                {pending
                  ? "Saving..."
                  : mode === "create"
                    ? "Create region"
                    : "Save changes"}
              </Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CityFormDialog({
  mode,
  city,
  regions,
  onClose,
  onSuccess,
}: {
  mode: "create" | "edit";
  city?: City;
  regions: readonly Region[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const schema = mode === "create" ? createCitySchema : updateCitySchema;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<{ name: string; regionId: string }, unknown, CreateCityInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: city?.name ?? "",
      regionId: city?.regionId ?? regions[0]?.id ?? "",
    },
  });

  function submitValues(values: CreateCityInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    startTransition(async () => {
      try {
        const res =
          mode === "create"
            ? await createCityAction(values)
            : await updateCityAction(city!.id, values);

        if (res.ok) {
          onSuccess(res.message ?? `City "${res.data.name}" saved.`);
          return;
        }
        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            setError(
              key as FieldPath<{ name: string; regionId: string }>,
              { message },
              focused ? undefined : { shouldFocus: true },
            );
            focused = true;
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not save city. Please try again.");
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
          <DialogTitle>{mode === "create" ? "Add City" : "Edit City"}</DialogTitle>
          <DialogDescription>
            Cities belong to a single region within your organization.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            void handleSubmit(submitValues)(event);
          }}
          noValidate
        >
          <fieldset
            disabled={pending || regions.length === 0}
            className="space-y-4"
          >
            <FormField
              label="City Name"
              htmlFor="city-name"
              error={errors.name?.message}
            >
              <Input
                id="city-name"
                className="h-9 bg-background"
                placeholder="e.g. Prayagraj"
                aria-invalid={!!errors.name}
                {...register("name")}
              />
            </FormField>

            <FormField
              label="Region"
              htmlFor="city-region"
              error={errors.regionId?.message}
            >
              <select
                id="city-region"
                className={selectCls}
                aria-invalid={!!errors.regionId}
                {...register("regionId")}
              >
                <option value="">Select region</option>
                {regions.map((region) => (
                  <option key={region.id} value={region.id}>
                    {region.name} ({region.code})
                  </option>
                ))}
              </select>
            </FormField>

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
              <Button type="submit" disabled={pending || regions.length === 0}>
                {pending
                  ? "Saving..."
                  : mode === "create"
                    ? "Create city"
                    : "Save changes"}
              </Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RegionsCitiesManager({
  regions,
  cities,
  branches,
}: {
  regions: Region[];
  cities: City[];
  branches: Branch[];
}) {
  const router = useRouter();
  const [regionFilter, setRegionFilter] = useState("all");
  const [regionDialog, setRegionDialog] = useState<
    { mode: "create" } | { mode: "edit"; region: Region } | null
  >(null);
  const [cityDialog, setCityDialog] = useState<
    { mode: "create" } | { mode: "edit"; city: City } | null
  >(null);
  const [notice, setNotice] = useState<string | null>(null);

  const regionById = useMemo(
    () => new Map(regions.map((r) => [r.id, r])),
    [regions],
  );
  const branchCountByCity = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of branches) {
      map.set(b.cityId, (map.get(b.cityId) ?? 0) + 1);
    }
    return map;
  }, [branches]);
  const branchCountByRegion = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of branches) {
      map.set(b.regionId, (map.get(b.regionId) ?? 0) + 1);
    }
    return map;
  }, [branches]);

  const filteredCities = useMemo(
    () =>
      regionFilter === "all"
        ? cities
        : cities.filter((c) => c.regionId === regionFilter),
    [cities, regionFilter],
  );

  function handleSuccess(message: string) {
    setRegionDialog(null);
    setCityDialog(null);
    setNotice(message);
    router.refresh();
  }

  return (
    <div className="space-y-component">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <OverviewStat
          label="Total Regions"
          value={regions.length}
          icon={Globe}
          iconClassName="bg-info/10 text-info ring-info/20"
        />
        <OverviewStat
          label="Total Cities"
          value={cities.length}
          icon={MapPin}
          iconClassName="bg-success/10 text-success ring-success/20"
        />
        <OverviewStat
          label="Mapped Branches"
          value={branches.length}
          icon={Building2}
          iconClassName="bg-warning/10 text-warning ring-warning/20"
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

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="gap-0 overflow-hidden py-0">
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Regions</h2>
              <Badge variant="secondary" className="text-[11px] tabular-nums">
                {regions.length}
              </Badge>
            </div>
            <Button
              type="button"
              size="sm"
              className="h-8 px-3"
              onClick={() => {
                setNotice(null);
                setRegionDialog({ mode: "create" });
              }}
            >
              <Plus aria-hidden="true" />
              Add Region
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table aria-label="Organization regions" className="w-full text-left text-sm">
              <thead className="bg-muted/60">
                <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="px-4 py-2.5">Name</th>
                  <th scope="col" className="px-4 py-2.5">Code</th>
                  <th scope="col" className="px-4 py-2.5">Branches</th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {regions.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs text-muted-foreground">
                      No regions added yet.
                    </td>
                  </tr>
                ) : (
                  regions.map((region) => (
                    <tr key={region.id} className="hover:bg-muted/40">
                      <td className="px-4 py-2.5 font-medium">{region.name}</td>
                      <td className="px-4 py-2.5">
                        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                          {region.code}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                        {branchCountByRegion.get(region.id) ?? 0}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit ${region.name}`}
                          onClick={() => setRegionDialog({ mode: "edit", region })}
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="gap-0 overflow-hidden py-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Cities</h2>
              <Badge variant="secondary" className="text-[11px] tabular-nums">
                {filteredCities.length}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={regionFilter}
                onChange={(event) => setRegionFilter(event.target.value)}
                aria-label="Filter cities by region"
                className="h-8 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All regions</option>
                {regions.map((region) => (
                  <option key={region.id} value={region.id}>
                    {region.name}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                size="sm"
                className="h-8 px-3"
                disabled={regions.length === 0}
                onClick={() => {
                  setNotice(null);
                  setCityDialog({ mode: "create" });
                }}
              >
                <Plus aria-hidden="true" />
                Add City
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table aria-label="Organization cities" className="w-full text-left text-sm">
              <thead className="bg-muted/60">
                <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="px-4 py-2.5">City</th>
                  <th scope="col" className="px-4 py-2.5">Region</th>
                  <th scope="col" className="px-4 py-2.5">Branches</th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredCities.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-xs text-muted-foreground">
                      No cities found for this selection.
                    </td>
                  </tr>
                ) : (
                  filteredCities.map((city) => (
                    <tr key={city.id} className="hover:bg-muted/40">
                      <td className="px-4 py-2.5 font-medium">{city.name}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {regionById.get(city.regionId)?.name ?? city.regionId}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                        {branchCountByCity.get(city.id) ?? 0}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit ${city.name}`}
                          onClick={() => setCityDialog({ mode: "edit", city })}
                        >
                          <Pencil aria-hidden="true" />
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

      {regionDialog ? (
        <RegionFormDialog
          mode={regionDialog.mode}
          region={regionDialog.mode === "edit" ? regionDialog.region : undefined}
          onClose={() => setRegionDialog(null)}
          onSuccess={handleSuccess}
        />
      ) : null}

      {cityDialog ? (
        <CityFormDialog
          mode={cityDialog.mode}
          city={cityDialog.mode === "edit" ? cityDialog.city : undefined}
          regions={regions}
          onClose={() => setCityDialog(null)}
          onSuccess={handleSuccess}
        />
      ) : null}
    </div>
  );
}
