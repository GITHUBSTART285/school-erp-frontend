"use client";

import { useMemo } from "react";

import { Badge } from "@/components/atoms/badge";
import { Separator } from "@/components/atoms/separator";
import { ActiveStatusBadge } from "@/components/molecules/active-status-badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import { ROLES } from "@/constants/rbac";
import { formatDateTime } from "@/lib/format";
import { getUserPermissions } from "@/lib/rbac";
import type {
  AssignableRegionOption,
  LinkableStudentOption,
  ManagedUser,
} from "@/types/users/user-management.types";

export function ViewUserDialog({
  user,
  branchScopeLabel,
  studentsById,
  regionsById,
  onClose,
}: {
  user: ManagedUser;
  branchScopeLabel: string;
  studentsById: ReadonlyMap<string, LinkableStudentOption>;
  regionsById: ReadonlyMap<string, AssignableRegionOption>;
  onClose: () => void;
}) {
  const effectivePermissions = useMemo(
    () =>
      Array.from(
        getUserPermissions({
          id: user.id,
          name: user.fullName,
          email: user.email,
          roles: user.roles,
        }),
      ),
    [user],
  );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>{user.fullName}</span>
            <ActiveStatusBadge inactiveLabel="Disabled" isActive={user.isActive} />
          </DialogTitle>
          <DialogDescription>Login ID: {user.loginId}</DialogDescription>
        </DialogHeader>
        <Separator />
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Email</dt>
            <dd className="break-all text-right font-medium text-foreground">
              {user.email}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Mobile</dt>
            <dd className="tabular-nums font-medium text-foreground">
              {user.mobileNumber}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Branch Scope</dt>
            <dd className="text-right font-medium text-foreground">
              {branchScopeLabel}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Created</dt>
            <dd className="tabular-nums font-medium text-foreground">
              {formatDateTime(user.createdAt)}
            </dd>
          </div>
          <div className="space-y-1.5">
            <dt className="text-muted-foreground">Assigned Role</dt>
            <dd className="flex flex-wrap gap-1.5">
              {user.roles.map((roleId) => (
                <Badge
                  key={roleId}
                  variant="secondary"
                  className="rounded-md px-2 py-0.5 text-xs font-medium"
                >
                  {ROLES[roleId]?.label ?? roleId}
                </Badge>
              ))}
            </dd>
          </div>
          {user.roles.includes("CITY_REGIONAL_HEAD") ? (
            <div className="space-y-1.5">
              <dt className="text-muted-foreground">Assigned Regions</dt>
              <dd className="flex flex-wrap gap-1.5">
                {(user.assignedRegionIds ?? []).length === 0 ? (
                  <span className="text-xs text-muted-foreground">
                    None assigned
                  </span>
                ) : (
                  (user.assignedRegionIds ?? []).map((regionId) => {
                    const region = regionsById.get(regionId);
                    return (
                      <Badge
                        key={regionId}
                        variant="outline"
                        className="rounded-md px-2 py-0.5 text-xs font-normal"
                      >
                        {region
                          ? `${region.name} (${region.code})`
                          : regionId}
                      </Badge>
                    );
                  })
                )}
              </dd>
            </div>
          ) : null}
          {user.roles.includes("STUDENT") && user.studentId ? (
            <div className="space-y-1.5">
              <dt className="text-muted-foreground">Linked Student</dt>
              <dd className="text-xs font-medium text-foreground">
                {(() => {
                  const student = studentsById.get(user.studentId);
                  return student
                    ? `${student.name} (${student.admissionNo} · ${student.className}-${student.section})`
                    : user.studentId;
                })()}
              </dd>
            </div>
          ) : null}
          {user.roles.includes("PARENT_GUARDIAN") &&
          user.linkedStudentIds &&
          user.linkedStudentIds.length > 0 ? (
            <div className="space-y-1.5">
              <dt className="text-muted-foreground">Linked Students</dt>
              <dd className="flex flex-wrap gap-1.5">
                {user.linkedStudentIds.map((studentId) => {
                  const student = studentsById.get(studentId);
                  return (
                    <Badge
                      key={studentId}
                      variant="outline"
                      className="rounded-md px-2 py-0.5 text-xs font-normal"
                    >
                      {student
                        ? `${student.name} (${student.admissionNo} · ${student.className}-${student.section})`
                        : studentId}
                    </Badge>
                  );
                })}
              </dd>
            </div>
          ) : null}
          <div className="space-y-1.5">
            <dt className="text-muted-foreground">
              Effective Permissions (Role-derived)
            </dt>
            <dd className="flex flex-wrap gap-1.5">
              {effectivePermissions.length === 0 ? (
                <span className="text-xs text-muted-foreground">
                  None specified
                </span>
              ) : (
                effectivePermissions.map((permission) => (
                  <Badge
                    key={permission}
                    variant="outline"
                    className="rounded-md px-2 py-0.5 font-mono text-[11px] font-normal text-muted-foreground"
                  >
                    {permission}
                  </Badge>
                ))
              )}
            </dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
