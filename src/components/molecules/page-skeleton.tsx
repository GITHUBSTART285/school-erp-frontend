import { Skeleton } from "@/components/atoms/skeleton";

export function PageSkeleton({ label = "Loading page..." }: { label?: string }) {
  return (
    <div className="space-y-4" aria-busy="true">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-72 max-w-full" />
    </div>
  );
}
