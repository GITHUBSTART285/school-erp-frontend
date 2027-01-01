"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/atoms/button";

interface TablePaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  disabled?: boolean;
  variant?: "default" | "compact";
}

export function TablePagination({
  page,
  totalPages,
  onPageChange,
  disabled = false,
  variant = "default",
}: TablePaginationProps) {
  const isCompact = variant === "compact";
  const prevPage = Math.max(1, page - 1);
  const nextPage = Math.min(totalPages, page + 1);

  return (
    <div
      className={
        isCompact ? "flex items-center gap-1.5" : "flex items-center gap-2"
      }
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || page <= 1}
        onClick={() => onPageChange(prevPage)}
        aria-label="Previous page"
        className={isCompact ? "h-8 gap-1 px-2.5" : undefined}
      >
        <ChevronLeft
          className={isCompact ? "size-3.5" : undefined}
          aria-hidden="true"
        />
        {isCompact ? (
          "Previous"
        ) : (
          <span className="hidden sm:inline">Previous</span>
        )}
      </Button>
      <span
        className={
          isCompact
            ? "px-2 font-medium tabular-nums text-foreground"
            : "rounded-md border bg-card px-2.5 py-1 text-xs font-medium tabular-nums text-foreground"
        }
      >
        {isCompact
          ? `Page ${page} of ${totalPages}`
          : `${page} / ${totalPages}`}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || page >= totalPages}
        onClick={() => onPageChange(nextPage)}
        aria-label="Next page"
        className={isCompact ? "h-8 gap-1 px-2.5" : undefined}
      >
        {isCompact ? "Next" : <span className="hidden sm:inline">Next</span>}
        <ChevronRight
          className={isCompact ? "size-3.5" : undefined}
          aria-hidden="true"
        />
      </Button>
    </div>
  );
}
