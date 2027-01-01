import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface TableEmptyStateProps {
  colSpan: number;
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}

export function TableEmptyState({
  colSpan,
  icon: Icon,
  title,
  description,
  action,
}: TableEmptyStateProps) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-8 text-center">
        <div className="mx-auto flex max-w-xs flex-col items-center gap-2.5">
          <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">{title}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
          {action}
        </div>
      </td>
    </tr>
  );
}
