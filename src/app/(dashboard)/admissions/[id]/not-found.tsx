import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

import { buttonVariants } from "@/components/atoms/button";
import { Card, CardContent } from "@/components/atoms/card";
import { cn } from "@/lib/utils";

export default function AdmissionNotFound() {
  return (
    <Card className="mx-auto max-w-lg py-0">
      <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
          <SearchX className="size-6" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h1 className="font-display text-xl font-semibold">
            Enquiry not found
          </h1>
          <p className="text-sm text-muted-foreground">
            This enquiry does not exist or could not be loaded.
          </p>
        </div>
        <Link
          href="/admissions"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-2")}
        >
          <ArrowLeft aria-hidden="true" />
          Back to Admissions
        </Link>
      </CardContent>
    </Card>
  );
}
