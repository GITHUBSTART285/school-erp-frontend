"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DetailItem } from "@/components/molecules/detail-item";
import {
  Archive,
  ArrowLeft,
  ArrowLeftRight,
  Pencil,
  UserMinus,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/atoms/breadcrumb";
import { Button, buttonVariants } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { Separator } from "@/components/atoms/separator";
import { PERMISSIONS } from "@/constants/rbac";
import { useCurrentUser } from "@/hooks/use-permission";
import { hasAnyPermission, hasPermission, hasRole } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { DEMO_BRANCHES } from "@/schemas/students/student.schema";
import type { AuthUser } from "@/types/rbac/rbac.types";
import type { Student, StudentBranch } from "@/types/students/student.types";
import { DeleteStudentDialog } from "./delete-student-dialog";
import { StudentDocuments } from "./student-documents";
import { StudentFormDialog } from "./student-form-dialog";
import { TransferBranchDialog } from "./transfer-branch-dialog";
import { WithdrawStudentDialog } from "./withdraw-student-dialog";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}


const STUDENTS_MANAGE_PERMISSIONS = [
  PERMISSIONS.STUDENTS_FULL_ACCESS,
  PERMISSIONS.STUDENTS_MANAGE,
] as const;

const STUDENTS_TRANSFER_PERMISSIONS = [
  PERMISSIONS.STUDENTS_FULL_ACCESS,
  PERMISSIONS.STUDENTS_APPROVE_TRANSFER,
] as const;

function canManageStudentBranch(
  user: AuthUser | null,
  branch: StudentBranch,
): boolean {
  if (!user || !hasAnyPermission(user, STUDENTS_MANAGE_PERMISSIONS)) {
    return false;
  }
  if (hasRole(user, "SUPER_GROUP_ADMIN")) {
    return (user.authorizedBranchIds ?? []).includes(branch);
  }
  if (hasPermission(user, PERMISSIONS.STUDENTS_MANAGE)) {
    return Boolean(
      user.branchId &&
        DEMO_BRANCHES.includes(user.branchId as StudentBranch) &&
        user.branchId === branch,
    );
  }
  return false;
}

function canApproveStudentTransferForBranch(
  user: AuthUser | null,
  sourceBranch: StudentBranch,
): boolean {
  if (!user || !hasAnyPermission(user, STUDENTS_TRANSFER_PERMISSIONS)) {
    return false;
  }
  if (hasRole(user, "SUPER_GROUP_ADMIN")) {
    const allowed = new Set(user.authorizedBranchIds ?? []);
    return (
      allowed.has(sourceBranch) &&
      DEMO_BRANCHES.some(
        (target) => target !== sourceBranch && allowed.has(target),
      )
    );
  }
  return hasPermission(user, PERMISSIONS.STUDENTS_APPROVE_TRANSFER);
}

export function StudentProfile({
  student,
  transferTargetBranches,
}: {
  student: Student;
  transferTargetBranches?: readonly StudentBranch[];
}) {
  const user = useCurrentUser();
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);

  const isWithdrawn = Boolean(student.withdrawnAt);
  const isActive = student.status === "active";
  const branch =
    student.branch && DEMO_BRANCHES.includes(student.branch)
      ? student.branch
      : DEMO_BRANCHES[0];
  const canManageThisStudent = canManageStudentBranch(user, branch);
  const canTransferThisStudent =
    transferTargetBranches !== undefined
      ? transferTargetBranches.length > 0 &&
        canApproveStudentTransferForBranch(user, branch)
      : hasRole(user, "SUPER_GROUP_ADMIN") &&
        canApproveStudentTransferForBranch(user, branch);
  const transferHistory = student.transferHistory ?? [];

  return (
    <div className="space-y-component">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/dashboard" />}>
                Dashboard
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/students" />}>
                Students
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{student.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <Link
          href="/students"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          <ArrowLeft aria-hidden="true" />
          Back to Students
        </Link>
      </div>

      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar size="lg" className="size-14 shrink-0">
              <AvatarFallback className="bg-navy-800 text-base font-semibold text-white">
                {getInitials(student.name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="font-display text-xl font-semibold tracking-tight">
                  {student.name}
                </CardTitle>
                <Badge
                  className={cn(
                    isWithdrawn
                      ? "bg-warning/10 text-warning"
                      : isActive
                        ? "bg-success/10 text-success"
                        : "bg-destructive/10 text-destructive",
                  )}
                >
                  {isWithdrawn ? "Withdrawn" : isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
              <CardDescription>
                {student.admissionNo} · {student.className}-{student.section}
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManageThisStudent && !isWithdrawn ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditOpen(true)}
              >
                <Pencil aria-hidden="true" />
                Edit student
              </Button>
            ) : null}
            {canTransferThisStudent && !isWithdrawn && isActive ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTransferOpen(true)}
              >
                <ArrowLeftRight aria-hidden="true" />
                Transfer branch
              </Button>
            ) : null}
            {canManageThisStudent && !isWithdrawn ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setWithdrawOpen(true)}
              >
                <UserMinus aria-hidden="true" />
                Withdraw student
              </Button>
            ) : null}
            {canManageThisStudent && isWithdrawn ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setDeleteOpen(true)}
              >
                <Archive aria-hidden="true" />
                Archive student
              </Button>
            ) : null}
          </div>
        </CardHeader>

        <Separator />

        <CardContent className="p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold text-foreground">
            Student details
          </h2>
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <DetailItem label="Admission No" value={student.admissionNo} />
            <DetailItem label="Roll No" value={String(student.rollNumber)} />
            <DetailItem label="Branch" value={branch} />
            <DetailItem label="Full Name" value={student.name} />
            <DetailItem label="Class" value={student.className} />
            <DetailItem label="Section" value={student.section} />
            <DetailItem label="Gender" value={student.gender} />
            <DetailItem label="Category" value={student.category ?? "Not set"} />
            <DetailItem
              label="Status"
              value={isWithdrawn ? "Withdrawn" : isActive ? "Active" : "Inactive"}
            />
            {isWithdrawn ? (
              <>
                <DetailItem
                  label="Withdrawal Date"
                  value={student.withdrawnAt ?? "—"}
                />
                <DetailItem
                  label="Withdrawal Reason"
                  value={student.withdrawalReason ?? "—"}
                />
              </>
            ) : null}
            <div className="space-y-1">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Student ID
              </dt>
              <dd className="break-all font-mono text-xs text-muted-foreground">
                {student.id}
              </dd>
            </div>
          </dl>

          <Separator className="my-5" />

          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Guardians ({student.guardians.length})
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {student.guardians.map((guardian) => (
              <li
                key={guardian.id}
                className="rounded-lg border bg-muted/30 px-3.5 py-3"
              >
                <p className="break-words text-sm font-medium text-foreground">
                  {guardian.name}
                </p>
                <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                  {guardian.phone}
                </p>
              </li>
            ))}
          </ul>

          {transferHistory.length > 0 ? (
            <>
              <Separator className="my-5" />
              <h2 className="mb-3 text-sm font-semibold text-foreground">
                Transfer History ({transferHistory.length})
              </h2>
              <ul className="divide-y divide-border rounded-lg border">
                {transferHistory.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-0.5">
                      <p className="font-medium text-foreground">
                        {entry.fromBranch} → {entry.toBranch}
                      </p>
                      <p className="break-words text-xs text-muted-foreground">
                        {entry.reason}
                      </p>
                      {entry.approvedBy ? (
                        <p className="break-all text-xs text-muted-foreground">
                          Approved by: {entry.approvedBy}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-3 text-xs tabular-nums text-muted-foreground">
                      <span>Prev Roll {entry.previousRollNumber}</span>
                      {entry.newRollNumber !== undefined ? (
                        <span>New Roll: {entry.newRollNumber}</span>
                      ) : null}
                      <span>{entry.transferredAt}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </CardContent>
      </Card>

      <StudentDocuments
        studentId={student.id}
        documents={student.documents ?? []}
        readOnly={isWithdrawn || !canManageThisStudent}
        readOnlyReason={isWithdrawn ? "withdrawn" : "unauthorized"}
      />

      {editOpen && canManageThisStudent && !isWithdrawn ? (
        <StudentFormDialog
          key={student.id}
          open={editOpen}
          onOpenChange={setEditOpen}
          student={student}
        />
      ) : null}

      {transferOpen && canTransferThisStudent && !isWithdrawn && isActive ? (
        <TransferBranchDialog
          key={`${student.id}-${branch}`}
          open={transferOpen}
          onOpenChange={setTransferOpen}
          student={student}
          targetBranches={transferTargetBranches}
        />
      ) : null}

      {withdrawOpen && canManageThisStudent && !isWithdrawn ? (
        <WithdrawStudentDialog
          key={student.id}
          open={withdrawOpen}
          onOpenChange={setWithdrawOpen}
          student={student}
        />
      ) : null}

      {deleteOpen && canManageThisStudent && isWithdrawn ? (
        <DeleteStudentDialog
          key={student.id}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          student={student}
          onDeleted={() => router.replace("/students/archived")}
        />
      ) : null}
    </div>
  );
}
