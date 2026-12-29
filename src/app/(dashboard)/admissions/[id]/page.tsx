import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent, CardHeader } from "@/components/atoms/card";
import { Separator } from "@/components/atoms/separator";
import { Skeleton } from "@/components/atoms/skeleton";
import { UnauthorizedState } from "@/components/molecules/unauthorized-state";
import { AdmissionDetail } from "@/components/organisms/admissions/admission-detail";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { canAccessRoute } from "@/lib/rbac";
import { getAdmissionById } from "@/services/admissions/admissions.queries";

export const metadata: Metadata = {
  title: "Enquiry Details",
};

type Params = Promise<{ id: string }>;

async function AdmissionDetailContent({ params }: { params: Params }) {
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

  const { id } = await params;
  const enquiry = await getAdmissionById(id);

  if (!enquiry) {
    notFound();
  }

  return <AdmissionDetail enquiry={enquiry} />;
}

function DetailSkeleton() {
  return (
    <div className="space-y-component" aria-busy="true">
      <span className="sr-only">Loading enquiry details...</span>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-8 w-36" />
      </div>
      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-36" />
          </div>
          <Skeleton className="h-8 w-28" />
        </CardHeader>
        <Separator />
        <CardContent className="p-5 sm:p-6">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-36" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdmissionDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <AdmissionDetailContent params={params} />
    </Suspense>
  );
}
