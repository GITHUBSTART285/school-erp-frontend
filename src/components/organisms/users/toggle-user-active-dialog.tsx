"use client";

import { useRef, useState, useTransition } from "react";

import { setUserActiveAction } from "@/app/(dashboard)/settings/users/actions";
import { Button } from "@/components/atoms/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import type { ManagedUser } from "@/types/users/user-management.types";

export function ToggleUserActiveDialog({
  user,
  onClose,
  onSuccess,
}: {
  user: ManagedUser;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const nextActive = !user.isActive;

  function handleConfirm() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    startTransition(async () => {
      try {
        const res = await setUserActiveAction(user.id, nextActive);
        if (res.ok) {
          onSuccess(
            nextActive
              ? `${user.fullName} has been reactivated.`
              : `${user.fullName} has been deactivated and signed out.`,
          );
          return;
        }
        setServerError(res.message);
      } catch {
        setServerError(
          nextActive
            ? "Could not activate user. Please try again."
            : "Could not deactivate user. Please try again.",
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
            {nextActive ? "Activate User Account" : "Deactivate User Account"}
          </DialogTitle>
          <DialogDescription>
            {nextActive
              ? `Allow ${user.fullName} (${user.loginId}) to sign in again with their existing roles.`
              : `Prevent ${user.fullName} (${user.loginId}) from signing in. Any active sessions for this user will be signed out immediately.`}
          </DialogDescription>
        </DialogHeader>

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
                : "Deactivating..."
              : nextActive
                ? "Activate user"
                : "Deactivate user"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
