import { Suspense } from "react";
import type { Metadata } from "next";

import { PageSkeleton } from "@/components/molecules/page-skeleton";
import { ProtectedPage } from "@/components/molecules/protected-page";

export const metadata: Metadata = {
  title: "Attendance",
};

export default function AttendancePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProtectedPage
        route="/attendance"
        title="Attendance access restricted"
        description="Only Super / Group Admin accounts can access Attendance until module permissions are confirmed."
      >
        <h1 className="text-2xl font-semibold tracking-tight">Attendance</h1>
      </ProtectedPage>
    </Suspense>
  );
}
