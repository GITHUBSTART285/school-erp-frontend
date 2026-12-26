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
} from "@/components/ui/dialog";
import { deleteStudentAction } from "@/app/(dashboard)/students/actions";
import type { Student } from "@/features/students/types/student.types";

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
        setError("Could not delete student. Please try again.");
      } finally {
        deletingRef.current = false;
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete student</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete{" "}
            <span className="font-semibold text-foreground">{student.name}</span>{" "}
            ({student.admissionNo})? This action cannot be undone.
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
            {pending ? "Deleting..." : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
