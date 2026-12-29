import { Suspense } from "react";
import type { Metadata } from "next";

import { PageSkeleton } from "@/components/molecules/page-skeleton";
import { ProtectedPage } from "@/components/molecules/protected-page";

export const metadata: Metadata = {
  title: "HR",
};

export default function HRPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProtectedPage
        route="/hr"
        title="HR access restricted"
        description="Only Super / Group Admin and HR Manager accounts can access HR."
      >
        <h1 className="text-2xl font-semibold tracking-tight">HR</h1>
      </ProtectedPage>
    </Suspense>
  );
}
