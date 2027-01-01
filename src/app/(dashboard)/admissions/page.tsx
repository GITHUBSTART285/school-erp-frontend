import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle } from "lucide-react";

import { Card } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { UnauthorizedState } from "@/components/molecules/unauthorized-state";
import { AdmissionsManager } from "@/components/organisms/admissions/admissions-manager";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { canAccessRoute } from "@/lib/rbac";
import {
  CLASS_NAMES,
  DEMO_BRANCHES,
  ENQUIRY_STATUSES,
  ENQUIRY_TYPES,
  ENTRANCE_STATUSES,
} from "@/schemas/admissions/admission.schema";
import {
  getAdmissions,
  resolveAdmissionScope,
} from "@/services/admissions/admissions.queries";
import type {
  AdmissionBranch,
  EnquiryStatus,
  EnquiryType,
  EntranceStatus,
} from "@/types/admissions/admission.types";

export const metadata: Metadata = {
  title: "Admissions",
};

type SearchParams = Promise<{
  q?: string;
  branch?: string;
  type?: string;
  class?: string;
  status?: string;
  entrance?: string;
  page?: string;
}>;

const PAGE_SIZE = 10;

async function AdmissionsContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!canAccessRoute(user, "/admissions")) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Admissions access restricted"
          description="Only Super / Group Admin accounts can access Admissions until module permissions are confirmed."
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const scopeRes = resolveAdmissionScope(user);
  if (!scopeRes.ok) {
    if (scopeRes.code === "UNAVAILABLE") {
      return (
        <Card className="p-6">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-foreground"
          >
            <AlertTriangle
              className="mt-0.5 size-5 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold">Admissions service unavailable</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {scopeRes.message}
              </p>
            </div>
          </div>
        </Card>
      );
    }
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Admissions access restricted"
          description={scopeRes.message}
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const sp = await searchParams;
  const rawPage = sp.page ?? "";
  const page = /^\d+$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const branch =
    sp.branch && DEMO_BRANCHES.includes(sp.branch as AdmissionBranch)
      ? (sp.branch as AdmissionBranch)
      : undefined;

  if (branch && !scopeRes.data.allowedBranches.includes(branch)) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Branch access restricted"
          description="You can only view admission enquiries belonging to your authorized branches."
          backHref="/admissions"
          backLabel="View your authorized enquiries"
        />
      </div>
    );
  }

  const enquiryType =
    sp.type && ENQUIRY_TYPES.includes(sp.type as EnquiryType)
      ? (sp.type as EnquiryType)
      : undefined;
  const targetClass =
    sp.class && CLASS_NAMES.includes(sp.class) ? sp.class : undefined;
  const status =
    sp.status && ENQUIRY_STATUSES.includes(sp.status as EnquiryStatus)
      ? (sp.status as EnquiryStatus)
      : undefined;
  const entranceStatus =
    sp.entrance && ENTRANCE_STATUSES.includes(sp.entrance as EntranceStatus)
      ? (sp.entrance as EntranceStatus)
      : undefined;

  const dataRes = await getAdmissions(
    {
      q: (sp.q ?? "").slice(0, 100),
      branch,
      enquiryType,
      targetClass,
      status,
      entranceStatus,
      page,
      pageSize: PAGE_SIZE,
    },
    scopeRes.data,
  );

  if (!dataRes.ok) {
    if (dataRes.code === "UNAVAILABLE") {
      return (
        <Card className="p-6">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-foreground"
          >
            <AlertTriangle
              className="mt-0.5 size-5 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold">Admissions service unavailable</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {dataRes.message}
              </p>
            </div>
          </div>
        </Card>
      );
    }
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Admissions access restricted"
          description={dataRes.message}
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  return <AdmissionsManager data={dataRes.data} />;
}

function TableSkeleton() {
  return (
    <div className="space-y-component" aria-busy="true">
      <span className="sr-only">Loading admission enquiries...</span>
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
        <div className="flex flex-wrap gap-2.5 border-b bg-muted/30 px-4 py-2.5">
          <Skeleton className="h-9 w-full rounded-lg xl:max-w-sm" />
          <Skeleton className="h-9 w-40 rounded-lg" />
          <Skeleton className="h-9 w-40 rounded-lg" />
          <Skeleton className="h-9 w-40 rounded-lg" />
          <Skeleton className="h-9 w-40 rounded-lg" />
          <Skeleton className="h-9 w-40 rounded-lg" />
        </div>
        <div className="space-y-2.5 p-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function AdmissionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <div className="space-y-component">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Admissions
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage admission enquiries and counselor assignments.
          </p>
        </div>
        <span className="rounded-lg border bg-card px-3 py-2 text-xs font-medium text-muted-foreground">
          Demo data · In-memory storage
        </span>
      </div>
      <Suspense fallback={<TableSkeleton />}>
        <AdmissionsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
