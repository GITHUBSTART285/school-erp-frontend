"use client";

import { useRef, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, Trash2, Upload } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { Separator } from "@/components/atoms/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import {
  addStudentDocumentAction,
  removeStudentDocumentAction,
} from "@/app/(dashboard)/students/actions";
import { PERMISSIONS } from "@/constants/rbac";
import { useCurrentUser } from "@/hooks/use-permission";
import { hasAnyPermission } from "@/lib/rbac";
import {
  studentDocumentFormSchema,
  type StudentDocumentFormValues,
} from "@/schemas/students/student.schema";
import type { StudentDocument } from "@/types/students/student.types";

const STUDENTS_MANAGE_PERMISSIONS = [
  PERMISSIONS.STUDENTS_FULL_ACCESS,
  PERMISSIONS.STUDENTS_MANAGE,
] as const;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatFileType(mimeType: string): string {
  if (mimeType === "application/pdf") return "PDF";
  if (mimeType === "image/jpeg") return "JPEG";
  if (mimeType === "image/png") return "PNG";
  return mimeType;
}

function formatUploadedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function StudentDocuments({
  studentId,
  documents,
  readOnly = false,
  readOnlyReason = "withdrawn",
}: {
  studentId: string;
  documents: StudentDocument[];
  readOnly?: boolean;
  readOnlyReason?: "withdrawn" | "unauthorized";
}) {
  const user = useCurrentUser();
  const canManageDocuments = hasAnyPermission(user, STUDENTS_MANAGE_PERMISSIONS);
  const effectiveReadOnly = readOnly || !canManageDocuments;
  const effectiveReadOnlyReason =
    readOnly && readOnlyReason === "withdrawn" ? "withdrawn" : "unauthorized";

  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<StudentDocument | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removePending, startRemove] = useTransition();
  const submittingRef = useRef(false);
  const removingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    control,
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<StudentDocumentFormValues>({
    resolver: zodResolver(studentDocumentFormSchema),
    defaultValues: { name: "", file: null },
  });

  function submitValues(values: StudentDocumentFormValues) {
    if (effectiveReadOnly || submittingRef.current) return;
    const file = values.file;
    if (!(file instanceof File)) return;

    submittingRef.current = true;
    setServerError(null);

    const metadata = {
      name: values.name,
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
    };

    startTransition(async () => {
      try {
        const res = await addStudentDocumentAction(studentId, metadata);
        if (res.ok) {
          reset({ name: "", file: null });
          if (fileInputRef.current) fileInputRef.current.value = "";
          return;
        }
        if (res.fieldErrors) {
          if (res.fieldErrors.name) {
            setError("name", { message: res.fieldErrors.name }, { shouldFocus: true });
          }
          const fileMsg =
            res.fieldErrors.fileName ??
            res.fieldErrors.fileType ??
            res.fieldErrors.fileSize;
          if (fileMsg) {
            setError("file", { message: fileMsg }, { shouldFocus: !res.fieldErrors.name });
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not save document metadata. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  function handleRemoveOpenChange(nextOpen: boolean) {
    if (!nextOpen && (removePending || removingRef.current)) return;
    if (!nextOpen) {
      setRemoving(null);
      setRemoveError(null);
    }
  }

  function handleConfirmRemove() {
    if (effectiveReadOnly || !removing || removingRef.current) return;
    removingRef.current = true;
    setRemoveError(null);
    const docId = removing.id;

    startRemove(async () => {
      try {
        const res = await removeStudentDocumentAction(studentId, docId);
        if (res.ok) {
          setRemoving(null);
          return;
        }
        setRemoveError(res.message);
      } catch {
        setRemoveError("Could not remove document. Please try again.");
      } finally {
        removingRef.current = false;
      }
    });
  }

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex flex-col gap-1 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-2">
          <CardTitle className="text-sm font-semibold">Documents</CardTitle>
          <Badge variant="secondary" className="rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums">
            {documents.length}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Demo: files are not stored yet.
        </p>
      </CardHeader>

      <Separator />

      <CardContent className="space-y-5 p-5 sm:p-6">
        {effectiveReadOnly ? (
          <p className="rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            {effectiveReadOnlyReason === "withdrawn"
              ? "This student is withdrawn. Documents are read-only and cannot be added or removed."
              : "Documents are read-only for your account."}
          </p>
        ) : (
          <>
            <form
              onSubmit={(event) => {
                void handleSubmit(submitValues)(event);
              }}
              noValidate
            >
              <fieldset disabled={pending} className="min-w-0 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="doc-name">Document name</Label>
                    <Input
                      id="doc-name"
                      placeholder="e.g. Birth Certificate"
                      className="h-9 bg-background"
                      aria-invalid={!!errors.name}
                      aria-describedby={errors.name ? "doc-name-error" : undefined}
                      {...register("name")}
                    />
                    {errors.name?.message ? (
                      <p id="doc-name-error" role="alert" className="text-xs text-destructive">
                        {errors.name.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="doc-file">File (PDF, JPG, JPEG, PNG · max 5 MB)</Label>
                    <Controller
                      control={control}
                      name="file"
                      render={({ field }) => (
                        <Input
                          id="doc-file"
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                          className="h-9 bg-background file:mr-3 file:text-xs file:font-medium"
                          aria-invalid={!!errors.file}
                          aria-describedby={errors.file ? "doc-file-error" : undefined}
                          ref={(node) => {
                            fileInputRef.current = node;
                            field.ref(node);
                          }}
                          onBlur={field.onBlur}
                          onChange={(event) => {
                            const selected = event.target.files?.[0] ?? null;
                            field.onChange(selected);
                          }}
                        />
                      )}
                    />
                    {errors.file?.message ? (
                      <p id="doc-file-error" role="alert" className="text-xs text-destructive">
                        {String(errors.file.message)}
                      </p>
                    ) : null}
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

                <div className="flex justify-end">
                  <Button type="submit" size="sm" className="h-9" disabled={pending}>
                    <Upload aria-hidden="true" />
                    {pending ? "Adding..." : "Add document"}
                  </Button>
                </div>
              </fieldset>
            </form>

            <Separator />
          </>
        )}

        {documents.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <span className="flex size-10 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
              <FileText className="size-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium text-foreground">No documents added</p>
            <p className="text-xs text-muted-foreground">
              {effectiveReadOnly
                ? "No documents added for this student."
                : "Add document metadata using the form above."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border rounded-lg border">
            {documents.map((doc) => (
              <li
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <FileText className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="break-words text-sm font-medium text-foreground">
                      {doc.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      <span className="break-all">{doc.fileName}</span>
                      <Badge variant="secondary" className="rounded px-1.5 py-0 text-[10px] font-medium">
                        {formatFileType(doc.fileType)}
                      </Badge>
                      <span className="tabular-nums">{formatFileSize(doc.fileSize)}</span>
                      <span>{formatUploadedDate(doc.uploadedAt)}</span>
                    </div>
                  </div>
                </div>

                {!effectiveReadOnly ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRemoveError(null);
                      setRemoving(doc);
                    }}
                    aria-label={`Remove ${doc.name}`}
                    className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 aria-hidden="true" />
                    Remove
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      {removing && !effectiveReadOnly ? (
        <Dialog open onOpenChange={handleRemoveOpenChange}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Remove document</DialogTitle>
              <DialogDescription>
                Are you sure you want to remove{" "}
                <span className="font-semibold text-foreground">{removing.name}</span>{" "}
                ({removing.fileName})? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>

            {removeError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {removeError}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleRemoveOpenChange(false)}
                disabled={removePending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleConfirmRemove}
                disabled={removePending}
              >
                {removePending ? "Removing..." : "Remove"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </Card>
  );
}
