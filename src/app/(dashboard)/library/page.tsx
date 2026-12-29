import { Suspense } from "react";
import type { Metadata } from "next";

import { PageSkeleton } from "@/components/molecules/page-skeleton";
import { ProtectedPage } from "@/components/molecules/protected-page";

export const metadata: Metadata = {
  title: "Library",
};

export default function LibraryPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProtectedPage
        route="/library"
        title="Library access restricted"
        description="Only Super / Group Admin and Librarian accounts can access Library."
      >
        <h1 className="text-2xl font-semibold tracking-tight">Library</h1>
      </ProtectedPage>
    </Suspense>
  );
}
