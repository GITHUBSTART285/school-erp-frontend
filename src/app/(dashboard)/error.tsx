"use client";

import { ErrorState } from "@/components/molecules/error-state";

export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState title="Could not load this page" reset={reset} />;
}
