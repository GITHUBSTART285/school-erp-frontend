"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  History,
  Pencil,
  Plus,
  UserPlus,
} from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/atoms/breadcrumb";
import { Button, buttonVariants } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { Separator } from "@/components/atoms/separator";
import { Textarea } from "@/components/atoms/textarea";
import { cn } from "@/lib/utils";
import {
  addFollowUpAction,
  convertEnquiryAction,
  updateEntranceStatusAction,
} from "@/app/(dashboard)/admissions/actions";
import { StudentFormDialog } from "@/features/students/components/student-form-dialog";
import type { StudentInput } from "@/features/students/types/student.types";
import {
  ENQUIRY_STATUSES,
  ENTRANCE_STATUSES,
  followUpSchema,
  getTodayIsoDate,
  type FollowUpInput,
} from "@/features/admissions/schemas/admission.schema";
import type {
  AdmissionEnquiry,
  EnquiryStatus,
  EntranceStatus,
} from "@/features/admissions/types/admission.types";
import { AdmissionFormDialog } from "./admission-form-dialog";
import {
  AdmissionStatusBadge,
  EntranceStatusBadge,
} from "./admission-status-badge";

const selectCls =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40";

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

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="break-words text-sm font-medium text-foreground">
        {value}
      </dd>
    </div>
  );
}

export function AdmissionDetail({ enquiry }: { enquiry: AdmissionEnquiry }) {
  const [editOpen, setEditOpen] = useState(false);
  const [convertDefaults, setConvertDefaults] =
    useState<Partial<StudentInput> | null>(null);
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const [entranceDraft, setEntranceDraft] = useState<EntranceStatus | null>(null);
  const [entranceError, setEntranceError] = useState<string | null>(null);
  const [entrancePending, startEntranceTransition] = useTransition();
  const entranceSubmittingRef = useRef(false);

  const currentStatus: EnquiryStatus = enquiry.status ?? "New";
  const currentEntranceStatus: EntranceStatus =
    enquiry.entranceStatus ?? "Not required";
  const selectedEntranceStatus = entranceDraft ?? currentEntranceStatus;
  const followUps = enquiry.followUps ?? [];
  const isConverted = Boolean(enquiry.convertedStudentId);
  const canConvert = currentStatus === "Confirmed" && !isConverted;
  const minDate = getTodayIsoDate();

  function handleSaveEntranceStatus() {
    if (
      entranceSubmittingRef.current ||
      selectedEntranceStatus === currentEntranceStatus
    ) {
      return;
    }
    entranceSubmittingRef.current = true;
    setEntranceError(null);
    const nextStatus = selectedEntranceStatus;

    startEntranceTransition(async () => {
      try {
        const res = await updateEntranceStatusAction(enquiry.id, {
          entranceStatus: nextStatus,
        });
        if (res.ok) {
          setEntranceDraft(null);
          return;
        }
        setEntranceError(res.message);
      } catch {
        setEntranceError("Could not update entrance status. Please try again.");
      } finally {
        entranceSubmittingRef.current = false;
      }
    });
  }

  function openConvert() {
    setConvertDefaults({
      branch: enquiry.branch,
      className: enquiry.targetClass,
      name: enquiry.childName,
      guardians: [
        {
          id: crypto.randomUUID(),
          name: enquiry.parentName,
          phone: enquiry.phone,
        },
      ],
    });
  }

  const {
    control,
    register,
    handleSubmit,
    setError,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FollowUpInput>({
    resolver: zodResolver(followUpSchema),
    defaultValues: {
      note: "",
      status: currentStatus,
      nextReminderDate: "",
    },
  });

  const watchedStatus = useWatch({ control, name: "status" });
  const isNotInterested = watchedStatus === "Not interested";
  const statusField = register("status");

  function submitFollowUp(values: FollowUpInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    const payload: FollowUpInput = {
      note: values.note,
      status: values.status,
      nextReminderDate:
        values.status === "Not interested" ? "" : values.nextReminderDate ?? "",
    };

    startTransition(async () => {
      try {
        const res = await addFollowUpAction(enquiry.id, payload);
        if (res.ok) {
          reset({
            note: "",
            status: values.status,
            nextReminderDate: "",
          });
          return;
        }
        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            if (
              key === "note" ||
              key === "status" ||
              key === "nextReminderDate"
            ) {
              setError(
                key,
                { message },
                focused ? undefined : { shouldFocus: true },
              );
              focused = true;
            }
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not save follow-up. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <div className="space-y-component">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/dashboard" />}>
                Dashboard
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/admissions" />}>
                Admissions
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{enquiry.childName}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <Link
          href="/admissions"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          <ArrowLeft aria-hidden="true" />
          Back to Admissions
        </Link>
      </div>

      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="font-display text-xl font-semibold tracking-tight">
                {enquiry.childName}
              </CardTitle>
              <AdmissionStatusBadge status={currentStatus} />
            </div>
            <CardDescription>
              {enquiry.enquiryNo} · {enquiry.branch} · {enquiry.targetClass}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {isConverted && enquiry.convertedStudentId ? (
              <>
                <Badge className="gap-1 bg-success/10 font-semibold text-success">
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Converted
                </Badge>
                <Link
                  href={`/students/${encodeURIComponent(enquiry.convertedStudentId)}`}
                  className={cn(buttonVariants({ variant: "default", size: "sm" }))}
                >
                  View student profile
                </Link>
              </>
            ) : canConvert ? (
              <Button type="button" size="sm" onClick={openConvert}>
                <UserPlus aria-hidden="true" />
                Convert to admission
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditOpen(true)}
            >
              <Pencil aria-hidden="true" />
              Edit enquiry
            </Button>
          </div>
        </CardHeader>

        <Separator />

        <CardContent className="p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold text-foreground">
            Enquiry details
          </h2>
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <DetailItem label="Enquiry No" value={enquiry.enquiryNo} />
            <DetailItem label="Status" value={currentStatus} />
            <div className="space-y-1.5">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Entrance Status
              </dt>
              <dd className="space-y-2">
                <EntranceStatusBadge status={currentEntranceStatus} />
                <fieldset
                  disabled={entrancePending}
                  className="flex flex-wrap items-center gap-2"
                >
                  <select
                    aria-label="Entrance status"
                    value={selectedEntranceStatus}
                    onChange={(event) => {
                      setEntranceError(null);
                      setEntranceDraft(event.target.value as EntranceStatus);
                    }}
                    className={cn(selectCls, "h-8 w-auto min-w-36 text-xs")}
                  >
                    {ENTRANCE_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSaveEntranceStatus}
                    disabled={
                      entrancePending ||
                      selectedEntranceStatus === currentEntranceStatus
                    }
                    className="h-8"
                  >
                    {entrancePending ? "Saving..." : "Update"}
                  </Button>
                </fieldset>
                {entranceError ? (
                  <p role="alert" className="text-xs text-destructive">
                    {entranceError}
                  </p>
                ) : null}
              </dd>
            </div>
            <DetailItem label="Branch" value={enquiry.branch} />
            <DetailItem label="Enquiry Type" value={enquiry.enquiryType} />
            <DetailItem label="Target Class" value={enquiry.targetClass} />
            <DetailItem label="Child Name" value={enquiry.childName} />
            <DetailItem label="Parent Name" value={enquiry.parentName} />
            <DetailItem label="Phone" value={enquiry.phone} />
            <DetailItem label="Lead Source" value={enquiry.leadSource} />
            <DetailItem
              label="Assigned Counselor"
              value={enquiry.assignedCounselor}
            />
            <DetailItem
              label="Created"
              value={formatTimestamp(enquiry.createdAt)}
            />
          </dl>
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-col gap-1 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-2">
            <CardTitle className="text-sm font-semibold">Follow-ups</CardTitle>
            <Badge
              variant="secondary"
              className="rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums"
            >
              {followUps.length}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Saving a follow-up updates the enquiry status. History cannot be edited or deleted.
          </p>
        </CardHeader>

        <Separator />

        <CardContent className="space-y-5 p-5 sm:p-6">
          <form
            onSubmit={(event) => {
              void handleSubmit(submitFollowUp)(event);
            }}
            noValidate
          >
            <fieldset disabled={pending} className="min-w-0 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="followup-note">Follow-up note</Label>
                <Textarea
                  id="followup-note"
                  placeholder="Enter follow-up details (5–300 characters)"
                  className="min-h-20 bg-background"
                  aria-invalid={!!errors.note}
                  aria-describedby={errors.note ? "followup-note-error" : undefined}
                  {...register("note")}
                />
                {errors.note?.message ? (
                  <p
                    id="followup-note-error"
                    role="alert"
                    className="text-xs text-destructive"
                  >
                    {errors.note.message}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="followup-status">Status</Label>
                  <select
                    id="followup-status"
                    className={selectCls}
                    aria-invalid={!!errors.status}
                    aria-describedby={
                      errors.status ? "followup-status-error" : undefined
                    }
                    {...statusField}
                    onChange={(event) => {
                      statusField.onChange(event);
                      if (event.target.value === "Not interested") {
                        setValue("nextReminderDate", "", {
                          shouldValidate: false,
                        });
                      }
                    }}
                  >
                    {ENQUIRY_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                  {errors.status?.message ? (
                    <p
                      id="followup-status-error"
                      role="alert"
                      className="text-xs text-destructive"
                    >
                      {errors.status.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="followup-reminder">
                    Next reminder date (optional)
                  </Label>
                  <Input
                    id="followup-reminder"
                    type="date"
                    min={minDate}
                    disabled={isNotInterested}
                    className="h-9 bg-background disabled:bg-muted/40"
                    aria-invalid={!!errors.nextReminderDate}
                    aria-describedby={
                      errors.nextReminderDate
                        ? "followup-reminder-error"
                        : undefined
                    }
                    {...register("nextReminderDate")}
                  />
                  {isNotInterested ? (
                    <p className="text-xs text-muted-foreground">
                      No reminder is set for Not interested enquiries.
                    </p>
                  ) : null}
                  {errors.nextReminderDate?.message ? (
                    <p
                      id="followup-reminder-error"
                      role="alert"
                      className="text-xs text-destructive"
                    >
                      {errors.nextReminderDate.message}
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
                <Button
                  type="submit"
                  size="sm"
                  className="h-9"
                  disabled={pending}
                >
                  <Plus aria-hidden="true" />
                  {pending ? "Saving..." : "Save follow-up"}
                </Button>
              </div>
            </fieldset>
          </form>

          <Separator />

          {followUps.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <span className="flex size-10 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
                <History className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium text-foreground">
                No follow-ups recorded yet
              </p>
              <p className="text-xs text-muted-foreground">
                Use the form above to log the first follow-up.
              </p>
            </div>
          ) : (
            <ul
              aria-label="Follow-up history"
              className="divide-y divide-border rounded-lg border"
            >
              {followUps.map((entry) => (
                <li key={entry.id} className="space-y-2 px-4 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <AdmissionStatusBadge status={entry.status} />
                      {entry.nextReminderDate ? (
                        <span className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
                          <CalendarClock className="size-3.5" aria-hidden="true" />
                          Reminder: {entry.nextReminderDate}
                        </span>
                      ) : null}
                    </div>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {formatTimestamp(entry.createdAt)}
                    </span>
                  </div>
                  <p className="break-words text-sm text-foreground">
                    {entry.note}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {editOpen ? (
        <AdmissionFormDialog
          key={enquiry.id}
          open={editOpen}
          onOpenChange={setEditOpen}
          enquiry={enquiry}
        />
      ) : null}

      {convertDefaults ? (
        <StudentFormDialog
          key={`convert-${enquiry.id}`}
          open
          onOpenChange={(open) => {
            if (!open) setConvertDefaults(null);
          }}
          student={null}
          initialValues={convertDefaults}
          onSubmitAction={(values) => convertEnquiryAction(enquiry.id, values)}
        />
      ) : null}
    </div>
  );
}
