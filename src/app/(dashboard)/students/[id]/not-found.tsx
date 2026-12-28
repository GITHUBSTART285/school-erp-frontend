import Link from "next/link";
import { ArrowLeft, UserX } from "lucide-react";

import { buttonVariants } from "@/components/atoms/button";
import { Card, CardContent } from "@/components/atoms/card";
import { cn } from "@/lib/utils";

export default function StudentNotFound() {
  return (
    <Card className="mx-auto w-full max-w-lg py-0">
      <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <UserX className="size-6" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <h1 className="font-display text-lg font-semibold">
            Student not found
          </h1>
          <p className="text-sm text-muted-foreground">
            This student record does not exist or may have been deleted.
          </p>
        </div>
        <Link
          href="/students"
          className={cn(buttonVariants({ variant: "default" }), "mt-2")}
        >
          <ArrowLeft aria-hidden="true" />
          Back to Students
        </Link>
      </CardContent>
    </Card>
  );
}
