"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";

import { Button, buttonVariants } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { cn } from "@/lib/utils";

export default function GlobalRouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-svh flex-1 items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md py-0 text-center">
        <CardHeader className="items-center gap-2 p-6 pb-3">
          <span className="flex size-12 items-center justify-center rounded-xl border border-destructive/20 bg-destructive/10 text-destructive">
            <AlertTriangle className="size-6" aria-hidden="true" />
          </span>
          <CardTitle className="font-display text-xl font-semibold">
            Something went wrong
          </CardTitle>
          <CardDescription>
            An unexpected error occurred while rendering this page.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap justify-center gap-2 p-6 pt-3">
          <Button type="button" size="sm" onClick={reset}>
            Try again
          </Button>
          <Link
            href="/"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Go to Home
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
