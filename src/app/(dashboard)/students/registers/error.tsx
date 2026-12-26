"use client";

import { Button } from "@/components/atoms/button";

export default function StudentRegistersError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="rounded-2xl border bg-card p-8 text-center shadow-sm">
      <p className="font-display text-lg font-semibold">
        Could not load student registers
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Something went wrong. Please try again.
      </p>
      <Button onClick={reset} className="mt-4">
        Try again
      </Button>
    </div>
  );
}
