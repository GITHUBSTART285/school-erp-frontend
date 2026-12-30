import { Suspense } from "react";
import type { Metadata } from "next";

import { PageSkeleton } from "@/components/molecules/page-skeleton";
import { ProtectedPage } from "@/components/molecules/protected-page";

export const metadata: Metadata = {
  title: "Teachers",
};

export default function TeachersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProtectedPage
        route="/teachers"
        title="Teachers access restricted"
        description="Only Super / Group Admin accounts can access Teachers until module permissions are confirmed."
      >
        <h1 className="text-2xl font-semibold tracking-tight">Teachers</h1>
      </ProtectedPage>
    </Suspense>
  );
}
