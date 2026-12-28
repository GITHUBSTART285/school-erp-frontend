import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";

import { buttonVariants } from "@/components/atoms/button";
import { Card, CardContent } from "@/components/atoms/card";
import { cn } from "@/lib/utils";

type UnauthorizedStateProps = {
  title?: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
};

export function UnauthorizedState({
  title = "Access denied",
  description = "You do not have permission to view this page.",
  backHref = "/dashboard",
  backLabel = "Back to Dashboard",
}: UnauthorizedStateProps) {
  return (
    <Card className="mx-auto max-w-lg py-0">
      <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
          <ShieldAlert className="size-6" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h1 className="font-display text-xl font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Link
          href={backHref}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "mt-2",
          )}
        >
          <ArrowLeft aria-hidden="true" />
          {backLabel}
        </Link>
      </CardContent>
    </Card>
  );
}
