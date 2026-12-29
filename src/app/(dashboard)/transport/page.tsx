import { Suspense } from "react";
import type { Metadata } from "next";

import { PageSkeleton } from "@/components/molecules/page-skeleton";
import { ProtectedPage } from "@/components/molecules/protected-page";

export const metadata: Metadata = {
  title: "Transport",
};

export default function TransportPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProtectedPage
        route="/transport"
        title="Transport access restricted"
        description="Only Super / Group Admin and Transport Manager accounts can access Transport."
      >
        <h1 className="text-2xl font-semibold tracking-tight">Transport</h1>
      </ProtectedPage>
    </Suspense>
  );
}
