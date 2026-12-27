import { Suspense } from "react";
import type { Metadata } from "next";

import { Card } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { AdmissionsManager } from "@/features/admissions/components/admissions-manager";
import {
  CLASS_NAMES,
  DEMO_BRANCHES,
  ENQUIRY_STATUSES,
  ENQUIRY_TYPES,
  ENTRANCE_STATUSES,
} from "@/features/admissions/schemas/admission.schema";
import { getAdmissions } from "@/features/admissions/services/admissions.queries";
import type {
  AdmissionBranch,
  EnquiryStatus,
  EnquiryType,
  EntranceStatus,
} from "@/features/admissions/types/admission.types";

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
  const sp = await searchParams;
  const rawPage = sp.page ?? "";
  const page = /^\d+$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const branch =
    sp.branch && DEMO_BRANCHES.includes(sp.branch as AdmissionBranch)
      ? (sp.branch as AdmissionBranch)
      : undefined;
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

  const data = await getAdmissions({
    q: (sp.q ?? "").slice(0, 100),
    branch,
    enquiryType,
    targetClass,
    status,
    entranceStatus,
    page,
    pageSize: PAGE_SIZE,
  });

  return <AdmissionsManager data={data} />;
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
