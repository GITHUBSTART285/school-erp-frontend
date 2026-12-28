"use client";

import { ErrorState } from "@/components/molecules/error-state";

export default function StudentsError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <ErrorState
      title="Could not load students"
      reset={reset}
    />
  );
}
