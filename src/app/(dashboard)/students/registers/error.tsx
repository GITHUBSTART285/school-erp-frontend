"use client";

import { ErrorState } from "@/components/molecules/error-state";

export default function StudentRegistersError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <ErrorState
      title="Could not load student registers"
      reset={reset}
    />
  );
}
