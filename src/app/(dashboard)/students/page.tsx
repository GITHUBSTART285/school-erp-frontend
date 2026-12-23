import { Suspense } from "react";
import type { Metadata } from "next";
import { StudentsManager } from "@/features/students/components/students-manager";
import { getStudents } from "@/features/students/services/students.queries";

export const metadata: Metadata = {
  title: "Students",
};

type SearchParams = Promise<{ q?: string; class?: string; page?: string }>;

const PAGE_SIZE = 10;

async function StudentsContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const data = await getStudents({
    q: (sp.q ?? "").slice(0, 100),
    className: sp.class ?? "all",
    page,
    pageSize: PAGE_SIZE,
  });

  return <StudentsManager data={data} />;
}

function TableSkeleton() {
  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm" aria-busy="true">
      <div className="h-9 w-72 animate-pulse rounded-lg bg-muted" />
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-muted/70" />
      ))}
    </div>
  );
}

export default function StudentsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Students</h1>
        <p className="text-sm text-muted-foreground">Manage all enrolled students.</p>
      </div>
      <Suspense fallback={<TableSkeleton />}>
        <StudentsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
