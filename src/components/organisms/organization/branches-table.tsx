"use client";

import {
  Building2,
  Eye,
  Pencil,
  Power,
  PowerOff,
  SearchX,
} from "lucide-react";

import { Button } from "@/components/atoms/button";
import { ActiveStatusBadge } from "@/components/molecules/active-status-badge";
import { TableEmptyState } from "@/components/molecules/table-empty-state";
import { cn } from "@/lib/utils";
import type {
  Branch,
  City,
  Region,
} from "@/types/organization/organization.types";

export function BranchesTable({
  branches,
  regionById,
  cityById,
  hasFilters,
  isDevMode,
  onClearFilters,
  onView,
  onEdit,
  onToggle,
}: {
  branches: readonly Branch[];
  regionById: ReadonlyMap<string, Region>;
  cityById: ReadonlyMap<string, City>;
  hasFilters: boolean;
  isDevMode: boolean;
  onClearFilters: () => void;
  onView: (branch: Branch) => void;
  onEdit: (branch: Branch) => void;
  onToggle: (branch: Branch) => void;
}) {
  return (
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
          {branches.length === 0 ? (
            <TableEmptyState
              colSpan={6}
              icon={hasFilters ? SearchX : Building2}
              title={hasFilters ? "No matching branches" : "No branches yet"}
              description={
                hasFilters
                  ? "No branches match your current search or filter selection."
                  : isDevMode
                    ? "Use Add Branch above to create branches for your organization."
                    : "Branch records will appear here once connected to the backend."
              }
              action={
                hasFilters ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onClearFilters}
                    className="mt-1 h-9 px-4"
                  >
                    Clear filters
                  </Button>
                ) : null
              }
            />
          ) : (
            branches.map((branch) => {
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
                    <ActiveStatusBadge isActive={branch.isActive} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => onView(branch)}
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
                        onClick={() => onEdit(branch)}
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
                        onClick={() => onToggle(branch)}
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
  );
}
