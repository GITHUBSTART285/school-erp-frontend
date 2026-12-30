import Link from "next/link";
import { FileQuestion } from "lucide-react";

import { buttonVariants } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-1 items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md py-0 text-center">
        <CardHeader className="items-center gap-2 p-6 pb-3">
          <span className="flex size-12 items-center justify-center rounded-xl border bg-muted/40 text-muted-foreground">
            <FileQuestion className="size-6" aria-hidden="true" />
          </span>
          <CardTitle className="font-display text-xl font-semibold">
            Page not found
          </CardTitle>
          <CardDescription>
            The page you requested does not exist or has not been implemented yet.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center gap-2 p-6 pt-3">
          <Link
            href="/"
            className={cn(buttonVariants({ variant: "default", size: "sm" }))}
          >
            Go to Home
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
