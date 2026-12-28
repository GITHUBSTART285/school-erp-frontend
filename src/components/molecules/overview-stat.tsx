import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/atoms/card";
import { cn } from "@/lib/utils";

interface OverviewStatProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  iconClassName: string;
}

export function OverviewStat({
  label,
  value,
  icon: Icon,
  iconClassName,
}: OverviewStatProps) {
  return (
    <Card className="h-full min-w-0 flex-row items-center gap-3.5 p-4">
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset",
          iconClassName,
        )}
      >
        <Icon className="size-5" aria-hidden="true" />
      </div>

      <div className="min-w-0 space-y-0.5">
        <p className="font-display text-2xl font-bold leading-none tracking-tight tabular-nums text-foreground">
          {value}
        </p>

        <p className="truncate text-xs font-medium text-muted-foreground">
          {label}
        </p>
      </div>
    </Card>
  );
}