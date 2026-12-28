import { Button } from "@/components/atoms/button";

interface ErrorStateProps {
  title: string;
  reset: () => void;
}

export function ErrorState({ title, reset }: ErrorStateProps) {
  return (
    <div className="rounded-2xl border bg-card p-8 text-center shadow-sm">
      <p className="font-display text-lg font-semibold">{title}</p>

      <p className="mt-1 text-sm text-muted-foreground">
        Something went wrong. Please try again.
      </p>

      <Button onClick={reset} className="mt-4">
        Try again
      </Button>
    </div>
  );
}