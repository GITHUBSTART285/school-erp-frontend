import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { getParentsList } from "@/features/students/services/students.queries";

export const metadata: Metadata = {
  title: "Parents",
};

async function ParentsContent() {
  const parents = await getParentsList();

  if (parents.length === 0) {
    return (
      <Card className="py-0">
        <CardContent className="flex flex-col items-center gap-2.5 p-8 text-center">
          <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
            <Users className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-foreground">
            No guardians found
          </p>
          <p className="text-xs text-muted-foreground">
            Guardians appear here once students are added.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-row items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <CardTitle className="text-sm font-semibold">
            Parents &amp; Guardians
          </CardTitle>
          <Badge variant="secondary" className="rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums">
            {parents.length}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table aria-label="Parents and guardians list" className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="whitespace-nowrap px-4 py-2.5">
                  Guardian Name
                </th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5">
                  Phone
                </th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5">
                  Linked Children
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {parents.map((parent) => (
                <tr key={parent.id} className="hover:bg-muted/40">
                  <td className="px-4 py-3 font-medium text-foreground">
                    {parent.name}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted-foreground">
                    {parent.phone}
                  </td>
                  <td className="px-4 py-3">
                    <ul className="flex flex-wrap gap-2">
                      {parent.children.map((child) => (
                        <li key={child.id}>
                          <Link
                            href={`/students/${encodeURIComponent(child.id)}`}
                            className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs font-medium text-link hover:border-link/40 hover:text-link-hover hover:underline"
                          >
                            <span>{child.name}</span>
                            <span className="text-muted-foreground">
                              ({child.className}-{child.section})
                            </span>
                            {child.withdrawnAt ? (
                              <Badge className="bg-warning/10 px-1.5 py-0 text-[10px] text-warning">
                                Withdrawn
                              </Badge>
                            ) : null}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function ParentsSkeleton() {
  return (
    <Card className="gap-0 overflow-hidden py-0" aria-busy="true">
      <span className="sr-only">Loading parents...</span>
      <div className="border-b px-4 py-3">
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="space-y-3 p-4">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-10 w-full rounded-lg" />
        ))}
      </div>
    </Card>
  );
}

export default function ParentsPage() {
  return (
    <div className="space-y-component">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Parents
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Guardians and their linked students.
        </p>
      </div>
      <Suspense fallback={<ParentsSkeleton />}>
        <ParentsContent />
      </Suspense>
    </div>
  );
}
