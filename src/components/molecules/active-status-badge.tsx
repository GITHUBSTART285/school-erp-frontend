import { Badge } from "@/components/atoms/badge";
import { cn } from "@/lib/utils";

type ActiveStatusBadgeProps = {
  isActive: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
};

export function ActiveStatusBadge({
  isActive,
  activeLabel = "Active",
  inactiveLabel = "Inactive",
}: ActiveStatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap rounded-md border-transparent px-2 py-0.5 text-[11px] font-medium",
        isActive
          ? "bg-success/10 text-success"
          : "bg-destructive/10 text-destructive",
      )}
    >
      {isActive ? activeLabel : inactiveLabel}
    </Badge>
  );
}
