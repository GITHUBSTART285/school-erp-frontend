import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Card, CardContent, CardHeader } from "@/components/atoms/card";
import { Separator } from "@/components/atoms/separator";
import { Skeleton } from "@/components/atoms/skeleton";
import { StudentProfile } from "@/features/students/components/student-profile";
import { getStudentById } from "@/features/students/services/students.queries";

export const metadata: Metadata = {
  title: "Student Profile",
};

type Params = Promise<{ id: string }>;

async function StudentProfileContent({ params }: { params: Params }) {
  const { id } = await params;
  const student = await getStudentById(id);

  if (!student) {
    notFound();
  }

  return <StudentProfile student={student} />;
}

function ProfileSkeleton() {
  return (
    <div className="space-y-component" aria-busy="true">
      <span className="sr-only">Loading student profile...</span>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-8 w-36" />
      </div>
      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4">
            <Skeleton className="size-14 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-8 w-32" />
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="p-5 sm:p-6">
          <Skeleton className="mb-4 h-4 w-28" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-36" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function StudentProfilePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <StudentProfileContent params={params} />
    </Suspense>
  );
}
