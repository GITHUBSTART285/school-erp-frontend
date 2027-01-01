"use client";

import { useRef, useState, useTransition } from "react";
import { AlertTriangle } from "lucide-react";

import { setBranchActiveAction } from "@/app/(dashboard)/settings/branches/actions";
import { Button } from "@/components/atoms/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import type { Branch } from "@/types/organization/organization.types";

export function ToggleBranchStatusDialog({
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
