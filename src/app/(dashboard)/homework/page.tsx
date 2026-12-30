import { Suspense } from "react";
import type { Metadata } from "next";

import { PageSkeleton } from "@/components/molecules/page-skeleton";
import { ProtectedPage } from "@/components/molecules/protected-page";

export const metadata: Metadata = {
  title: "Homework",
};

export default function HomeworkPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProtectedPage
        route="/homework"
        title="Homework access restricted"
        description="Only Super / Group Admin accounts can access Homework until module permissions are confirmed."
      >
        <h1 className="text-2xl font-semibold tracking-tight">Homework</h1>
      </ProtectedPage>
    </Suspense>
  );
}
