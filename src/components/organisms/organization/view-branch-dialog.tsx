"use client";

import { Separator } from "@/components/atoms/separator";
import { ActiveStatusBadge } from "@/components/molecules/active-status-badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import { formatDateTime } from "@/lib/format";
import type {
  Branch,
  City,
  Region,
} from "@/types/organization/organization.types";

export function ViewBranchDialog({
  branch,
  organizationName,
  regionById,
  cityById,
  onClose,
}: {
  branch: Branch;
  organizationName: string;
  regionById: ReadonlyMap<string, Region>;
  cityById: ReadonlyMap<string, City>;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>{branch.name}</span>
            <ActiveStatusBadge isActive={branch.isActive} />
          </DialogTitle>
          <DialogDescription>
            {organizationName ? `${organizationName} · ` : ""}Code:{" "}
            {branch.code}
          </DialogDescription>
        </DialogHeader>
        <Separator />
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Branch ID</dt>
            <dd className="break-all text-right font-mono text-xs font-medium text-foreground">
              {branch.id}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Organization ID</dt>
            <dd className="break-all text-right font-mono text-xs font-medium text-foreground">
              {branch.organizationId}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Region</dt>
            <dd className="text-right font-medium text-foreground">
              {regionById.get(branch.regionId)?.name ?? branch.regionId}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">City</dt>
            <dd className="text-right font-medium text-foreground">
              {cityById.get(branch.cityId)?.name ?? branch.cityId}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Address</dt>
            <dd className="text-right font-medium text-foreground">
              {[
                branch.address?.line1,
                branch.address?.line2,
                branch.address?.postalCode,
              ]
                .filter(Boolean)
                .join(", ") || "Not set"}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Phone</dt>
            <dd className="tabular-nums font-medium text-foreground">
              {branch.contact?.phone || "Not set"}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Email</dt>
            <dd className="break-all text-right font-medium text-foreground">
              {branch.contact?.email || "Not set"}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Created</dt>
            <dd className="tabular-nums font-medium text-foreground">
              {formatDateTime(branch.createdAt)}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Updated</dt>
            <dd className="tabular-nums font-medium text-foreground">
              {formatDateTime(branch.updatedAt)}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
