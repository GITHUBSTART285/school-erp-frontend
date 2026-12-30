"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/atoms/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import { deleteStudentAction } from "@/app/(dashboard)/students/actions";
import type { Student } from "@/types/students/student.types";

type DeleteStudentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: Student;
  onDeleted?: (student: Student) => void;
};

export function DeleteStudentDialog({
  open,
  onOpenChange,
  student,
  onDeleted,
}: DeleteStudentDialogProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const deletingRef = useRef(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && (pending || deletingRef.current)) return;
    onOpenChange(nextOpen);
  }

  function handleConfirm() {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setError(null);
    startTransition(async () => {
      try {
        const res = await deleteStudentAction(student.id);
        if (res.ok) {
          onOpenChange(false);
          onDeleted?.(student);
          return;
        }
        setError(res.message);
      } catch {
        setError("Could not archive student. Please try again.");
      } finally {
        deletingRef.current = false;
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Archive student</DialogTitle>
          <DialogDescription>
            Move{" "}
            <span className="font-semibold text-foreground">{student.name}</span>{" "}
            ({student.admissionNo}) to Archived Students? All historical data is preserved via soft-delete, and any active linked STUDENT login account will be deactivated. You can restore this record later from Archived Students.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={pending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={pending}
          >
            {pending ? "Archiving..." : "Archive"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
