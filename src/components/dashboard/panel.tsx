import { cn } from "@/lib/utils";

export function Panel({
  title,
  action,
  className,
  children,
}: {
  title: string;
  action?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border bg-card shadow-sm", className)}>
      <div className="flex items-center justify-between bg-navy-800 px-4 py-3 text-sm font-semibold text-white">
        <span>{title}</span>
        {action && <span className="text-xs font-medium text-blue-200">{action}</span>}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}