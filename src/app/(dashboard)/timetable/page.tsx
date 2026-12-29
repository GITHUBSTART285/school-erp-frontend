import { Suspense } from "react";
import type { Metadata } from "next";

import { PageSkeleton } from "@/components/molecules/page-skeleton";
import { ProtectedPage } from "@/components/molecules/protected-page";

export const metadata: Metadata = {
  title: "Timetable",
};

export default function TimetablePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProtectedPage
        route="/timetable"
        title="Timetable access restricted"
        description="Only Super / Group Admin accounts can access Timetable until module permissions are confirmed."
      >
        <h1 className="text-2xl font-semibold tracking-tight">Timetable</h1>
      </ProtectedPage>
    </Suspense>
  );
}
