import { Suspense } from "react";
import type { Metadata } from "next";

import { PageSkeleton } from "@/components/molecules/page-skeleton";
import { ProtectedPage } from "@/components/molecules/protected-page";

export const metadata: Metadata = {
  title: "Examinations",
};

export default function ExaminationsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProtectedPage
        route="/examinations"
        title="Examinations access restricted"
        description="Only Super / Group Admin accounts can access Examinations until module permissions are confirmed."
      >
        <h1 className="text-2xl font-semibold tracking-tight">Examinations</h1>
      </ProtectedPage>
    </Suspense>
  );
}
