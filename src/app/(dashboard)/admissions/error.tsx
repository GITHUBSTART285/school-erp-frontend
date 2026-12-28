"use client";

import { ErrorState } from "@/components/molecules/error-state";

export default function AdmissionsError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <ErrorState
      title="Could not load admission enquiries"
      reset={reset}
    />
  );
}
