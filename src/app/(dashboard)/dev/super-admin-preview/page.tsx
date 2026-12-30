import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/atoms/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/atoms/breadcrumb";
import { SuperAdminSection } from "@/components/organisms/dashboard/super-admin-section";
import { getDashboardSummary } from "@/services/dashboard/dashboard.service";

export const metadata: Metadata = {
  title: "Super Admin Dashboard Preview (Dev Only)",
  robots: { index: false, follow: false },
};

export default async function SuperAdminPreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  const summary = await getDashboardSummary();

  return (
    <div className="space-y-component">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/dashboard" />}>
              Dashboard
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Super Admin Preview</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Super Admin Dashboard Preview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Development-only visual preview. No authentication or Super Admin session is mocked.
          </p>
        </div>
        <Badge variant="secondary" className="text-xs font-medium">
          Development Preview
        </Badge>
      </div>

      <SuperAdminSection summary={summary.data} previewMode />
    </div>
  );
}
