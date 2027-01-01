"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Plus,
  Power,
  PowerOff,
  Search,
  X,
} from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import { OverviewStat } from "@/components/molecules/overview-stat";
import { nativeSelectClassName } from "@/lib/native-select";
import { cn } from "@/lib/utils";
import type {
  Branch,
  City,
  Region,
} from "@/types/organization/organization.types";
import { BranchFormDialog } from "./branch-form-dialog";
import { BranchesTable } from "./branches-table";
import { ToggleBranchStatusDialog } from "./toggle-branch-status-dialog";
import { ViewBranchDialog } from "./view-branch-dialog";

const filterSelectCls = nativeSelectClassName(
  { variant: "filter" },
  "sm:w-44",
);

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

        <BranchesTable
          branches={filteredBranches}
          regionById={regionById}
          cityById={cityById}
          hasFilters={hasFilters}
          isDevMode={isDevMode}
          onClearFilters={clearFilters}
          onView={setViewing}
          onEdit={setEditing}
          onToggle={setToggling}
        />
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
        <ViewBranchDialog
          branch={viewing}
          organizationName={organizationName}
          regionById={regionById}
          cityById={cityById}
          onClose={() => setViewing(null)}
        />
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
