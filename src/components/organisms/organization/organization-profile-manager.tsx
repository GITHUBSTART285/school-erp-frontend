"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Info,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Power,
  PowerOff,
  X,
} from "lucide-react";

import { updateOrganizationProfileAction } from "@/app/(dashboard)/settings/organization/actions";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import { Separator } from "@/components/atoms/separator";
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
import { cn } from "@/lib/utils";
import {
  updateOrganizationProfileSchema,
  type UpdateOrganizationProfileInput,
} from "@/schemas/organization/organization.schema";
import type { Organization } from "@/types/organization/organization.types";

export type OrganizationBranchSummary = {
  total: number;
  active: number;
  inactive: number;
};

type OrgProfileFormValues = {
  name: string;
  address?: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
  };
  contact?: {
    phone?: string;
    email?: string;
  };
};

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

function formatAddress(address: Organization["address"]): string | null {
  if (!address) return null;
  const parts = [
    address.line1,
    address.line2,
    address.city,
    address.state,
    address.postalCode,
  ].filter((part): part is string => Boolean(part?.trim()));
  return parts.length > 0 ? parts.join(", ") : null;
}

function normalizeFormPayload(values: OrgProfileFormValues) {
  const line1 = values.address?.line1?.trim() ?? "";
  const line2 = values.address?.line2?.trim() ?? "";
  const city = values.address?.city?.trim() ?? "";
  const state = values.address?.state?.trim() ?? "";
  const postalCode = values.address?.postalCode?.trim() ?? "";
  const phone = values.contact?.phone?.trim() ?? "";
  const email = values.contact?.email?.trim() ?? "";

  const address =
    line1 || line2 || city || state || postalCode
      ? {
          line1: line1 || undefined,
          line2: line2 || undefined,
          city: city || undefined,
          state: state || undefined,
          postalCode: postalCode || undefined,
        }
      : undefined;

  const contact =
    phone || email
      ? {
          phone: phone || undefined,
          email: email || undefined,
        }
      : undefined;

  return {
    name: values.name,
    address,
    contact,
  };
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap rounded-md border-transparent px-2 py-0.5 text-[11px] font-medium",
        isActive
          ? "bg-success/10 text-success"
          : "bg-destructive/10 text-destructive",
      )}
    >
      {isActive ? "Active" : "Inactive"}
    </Badge>
  );
}

function EditOrganizationDialog({
  organization,
  onClose,
  onSuccess,
}: {
  organization: Organization;
  onClose: () => void;
  onSuccess: (updated: Organization, message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<OrgProfileFormValues, unknown, UpdateOrganizationProfileInput>({
    resolver: zodResolver(updateOrganizationProfileSchema),
    defaultValues: {
      name: organization.name,
      address: {
        line1: organization.address?.line1 ?? "",
        line2: organization.address?.line2 ?? "",
        city: organization.address?.city ?? "",
        state: organization.address?.state ?? "",
        postalCode: organization.address?.postalCode ?? "",
      },
      contact: {
        phone: organization.contact?.phone ?? "",
        email: organization.contact?.email ?? "",
      },
    },
  });

  function submitValues(values: UpdateOrganizationProfileInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    const payload = normalizeFormPayload(values);

    startTransition(async () => {
      try {
        const res = await updateOrganizationProfileAction(payload);

        if (res.ok) {
          onSuccess(
            res.data,
            res.message ?? `Organization profile for "${res.data.name}" updated.`,
          );
          return;
        }

        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            setError(
              key as FieldPath<OrgProfileFormValues>,
              { message },
              focused ? undefined : { shouldFocus: true },
            );
            focused = true;
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not update organization profile. Please try again.");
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
      <DialogContent
        showCloseButton={!pending}
        className="max-h-[90vh] overflow-y-auto sm:max-w-xl"
      >
        <DialogHeader>
          <DialogTitle>Edit Organization Profile</DialogTitle>
          <DialogDescription>
            Update your organization&apos;s display name, address, and official contact details. Organization ID and code cannot be changed.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 rounded-lg border bg-muted/30 px-3 py-2.5 text-xs sm:grid-cols-2">
          <div>
            <span className="text-muted-foreground">
              Organization ID (immutable)
            </span>
            <p className="mt-0.5 break-all font-mono font-medium text-foreground">
              {organization.id}
            </p>
          </div>
          <div>
            <span className="text-muted-foreground">
              Organization Code (read-only)
            </span>
            <p className="mt-0.5 font-mono font-medium text-foreground">
              {organization.code}
            </p>
          </div>
        </div>

        <form
          onSubmit={(event) => {
            void handleSubmit(submitValues)(event);
          }}
          noValidate
        >
          <fieldset disabled={pending} className="min-w-0 space-y-4">
            <FormField
              label="Organization Name"
              htmlFor="org-name"
              error={errors.name?.message}
            >
              <Input
                id="org-name"
                className="h-9 bg-background"
                placeholder="e.g. Shri M. Raizada Global School"
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "org-name-error" : undefined}
                {...register("name")}
              />
            </FormField>

            <Separator />

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Head Office Address (Optional)
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <FormField
                    label="Address Line 1"
                    htmlFor="org-address-line1"
                    error={errors.address?.line1?.message}
                  >
                    <Input
                      id="org-address-line1"
                      className="h-9 bg-background"
                      placeholder="Street / campus road"
                      aria-invalid={!!errors.address?.line1}
                      aria-describedby={
                        errors.address?.line1
                          ? "org-address-line1-error"
                          : undefined
                      }
                      {...register("address.line1")}
                    />
                  </FormField>
                </div>

                <div className="sm:col-span-2">
                  <FormField
                    label="Address Line 2"
                    htmlFor="org-address-line2"
                    error={errors.address?.line2?.message}
                  >
                    <Input
                      id="org-address-line2"
                      className="h-9 bg-background"
                      placeholder="Area / landmark"
                      aria-invalid={!!errors.address?.line2}
                      aria-describedby={
                        errors.address?.line2
                          ? "org-address-line2-error"
                          : undefined
                      }
                      {...register("address.line2")}
                    />
                  </FormField>
                </div>

                <FormField
                  label="City"
                  htmlFor="org-address-city"
                  error={errors.address?.city?.message}
                >
                  <Input
                    id="org-address-city"
                    className="h-9 bg-background"
                    placeholder="e.g. Lucknow"
                    aria-invalid={!!errors.address?.city}
                    aria-describedby={
                      errors.address?.city ? "org-address-city-error" : undefined
                    }
                    {...register("address.city")}
                  />
                </FormField>

                <FormField
                  label="State"
                  htmlFor="org-address-state"
                  error={errors.address?.state?.message}
                >
                  <Input
                    id="org-address-state"
                    className="h-9 bg-background"
                    placeholder="e.g. Uttar Pradesh"
                    aria-invalid={!!errors.address?.state}
                    aria-describedby={
                      errors.address?.state
                        ? "org-address-state-error"
                        : undefined
                    }
                    {...register("address.state")}
                  />
                </FormField>

                <FormField
                  label="Postal Code"
                  htmlFor="org-address-postal-code"
                  error={errors.address?.postalCode?.message}
                >
                  <Input
                    id="org-address-postal-code"
                    inputMode="numeric"
                    maxLength={6}
                    className="h-9 bg-background tabular-nums"
                    placeholder="6-digit PIN"
                    aria-invalid={!!errors.address?.postalCode}
                    aria-describedby={
                      errors.address?.postalCode
                        ? "org-address-postal-code-error"
                        : undefined
                    }
                    {...register("address.postalCode")}
                  />
                </FormField>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Official Contact Details (Optional)
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Contact Number"
                  htmlFor="org-contact-phone"
                  error={errors.contact?.phone?.message}
                >
                  <Input
                    id="org-contact-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    className="h-9 bg-background tabular-nums"
                    placeholder="10-digit mobile"
                    aria-invalid={!!errors.contact?.phone}
                    aria-describedby={
                      errors.contact?.phone
                        ? "org-contact-phone-error"
                        : undefined
                    }
                    {...register("contact.phone")}
                  />
                </FormField>

                <FormField
                  label="Official Email"
                  htmlFor="org-contact-email"
                  error={errors.contact?.email?.message}
                >
                  <Input
                    id="org-contact-email"
                    type="email"
                    className="h-9 bg-background"
                    placeholder="office@school.com"
                    aria-invalid={!!errors.contact?.email}
                    aria-describedby={
                      errors.contact?.email
                        ? "org-contact-email-error"
                        : undefined
                    }
                    {...register("contact.email")}
                  />
                </FormField>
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

            <DialogFooter className="mt-2">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving..." : "Save changes"}
              </Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function OrganizationProfileManager({
  organization,
  branchSummary,
  isDevMode,
}: {
  organization: Organization;
  branchSummary: OrganizationBranchSummary | null;
  isDevMode: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const formattedAddress = formatAddress(organization.address);

  function handleSuccess(_updated: Organization, message: string) {
    setEditing(false);
    setNotice(message);
    router.refresh();
  }

  return (
    <div className="space-y-component">
      {branchSummary ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OverviewStat
            label="Total Branches"
            value={branchSummary.total}
            icon={Building2}
            iconClassName="bg-info/10 text-info ring-info/20"
          />
          <OverviewStat
            label="Active Branches"
            value={branchSummary.active}
            icon={Power}
            iconClassName="bg-success/10 text-success ring-success/20"
          />
          <OverviewStat
            label="Inactive Branches"
            value={branchSummary.inactive}
            icon={PowerOff}
            iconClassName="bg-destructive/10 text-destructive ring-destructive/20"
          />
        </div>
      ) : null}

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

      {isDevMode ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground"
        >
          <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
          <p>
            Changes made in development mode are stored in memory only and reset when the server restarts. Permanent persistence requires backend API integration.
          </p>
        </div>
      ) : null}

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              {organization.name}
            </h2>
            <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
              {organization.code}
            </span>
            <StatusBadge isActive={organization.isActive} />
          </div>

          <Button
            type="button"
            size="sm"
            onClick={() => {
              setNotice(null);
              setEditing(true);
            }}
            className="h-9 self-start px-3.5 sm:self-auto"
          >
            <Pencil aria-hidden="true" />
            Edit Profile
          </Button>
        </div>

        <dl className="grid gap-6 p-5 sm:grid-cols-2">
          <div className="space-y-1">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Organization Name
            </dt>
            <dd className="text-sm font-medium text-foreground">
              {organization.name}
            </dd>
          </div>

          <div className="space-y-1">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Organization Code
            </dt>
            <dd className="font-mono text-sm font-medium text-foreground">
              {organization.code}
            </dd>
          </div>

          <div className="space-y-1">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Organization ID (Immutable)
            </dt>
            <dd className="break-all font-mono text-xs font-medium text-foreground">
              {organization.id}
            </dd>
          </div>

          <div className="space-y-1">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Status
            </dt>
            <dd>
              <StatusBadge isActive={organization.isActive} />
            </dd>
          </div>

          <div className="space-y-1 sm:col-span-2">
            <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <MapPin className="size-3.5" aria-hidden="true" />
              Address Details
            </dt>
            <dd
              className={cn(
                "text-sm",
                formattedAddress
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {formattedAddress ?? "Not set"}
            </dd>
          </div>

          <div className="space-y-1">
            <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Phone className="size-3.5" aria-hidden="true" />
              Contact Number
            </dt>
            <dd
              className={cn(
                "text-sm tabular-nums",
                organization.contact?.phone
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {organization.contact?.phone ?? "Not set"}
            </dd>
          </div>

          <div className="space-y-1">
            <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Mail className="size-3.5" aria-hidden="true" />
              Official Email
            </dt>
            <dd
              className={cn(
                "break-all text-sm",
                organization.contact?.email
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {organization.contact?.email ?? "Not set"}
            </dd>
          </div>
        </dl>

        <Separator />

        <dl className="grid gap-4 bg-muted/30 px-5 py-3.5 text-xs sm:grid-cols-2">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
            <dt>Created:</dt>
            <dd className="font-medium tabular-nums text-foreground">
              {formatTimestamp(organization.createdAt)}
            </dd>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarClock className="size-3.5 shrink-0" aria-hidden="true" />
            <dt>Last Updated:</dt>
            <dd className="font-medium tabular-nums text-foreground">
              {formatTimestamp(organization.updatedAt)}
            </dd>
          </div>
        </dl>
      </Card>

      {editing ? (
        <EditOrganizationDialog
          organization={organization}
          onClose={() => setEditing(false)}
          onSuccess={handleSuccess}
        />
      ) : null}
    </div>
  );
}
