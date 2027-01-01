"use client";

import {
  Eye,
  KeyRound,
  Pencil,
  SearchX,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { ActiveStatusBadge } from "@/components/molecules/active-status-badge";
import { TableEmptyState } from "@/components/molecules/table-empty-state";
import { TablePagination } from "@/components/molecules/table-pagination";
import { ROLES } from "@/constants/rbac";
import { cn } from "@/lib/utils";
import type { ManagedUser } from "@/types/users/user-management.types";

export function getBranchScopeLabel(user: ManagedUser): string {
  if (user.authorizedBranchIds.length > 0) {
    return user.authorizedBranchIds.join(", ");
  }
  return user.branchId ?? "—";
}

export function UsersTable({
  users,
  totalFiltered,
  page,
  pageSize,
  totalPages,
  currentUserId,
  hasFilters,
  isDevMode,
  onClearFilters,
  onPageChange,
  onView,
  onEdit,
  onResetPassword,
  onToggleActive,
}: {
  users: readonly ManagedUser[];
  totalFiltered: number;
  page: number;
  pageSize: number;
  totalPages: number;
  currentUserId?: string;
  hasFilters: boolean;
  isDevMode: boolean;
  onClearFilters: () => void;
  onPageChange: (page: number) => void;
  onView: (user: ManagedUser) => void;
  onEdit: (user: ManagedUser) => void;
  onResetPassword: (user: ManagedUser) => void;
  onToggleActive: (user: ManagedUser) => void;
}) {
  return (
    <>
      <div className="overflow-x-auto">
        <table
          aria-label="Registered users list"
          className="w-full text-left text-sm"
        >
          <thead className="bg-muted/60">
            <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {[
                "Login ID",
                "Full Name",
                "Email",
                "Role",
                "Branch Scope",
                "Status",
              ].map((header) => (
                <th
                  key={header}
                  scope="col"
                  className="whitespace-nowrap px-4 py-2.5"
                >
                  {header}
                </th>
              ))}
              <th
                scope="col"
                className="whitespace-nowrap px-4 py-2.5 text-right"
              >
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {totalFiltered === 0 ? (
              <TableEmptyState
                colSpan={7}
                icon={hasFilters ? SearchX : Users}
                title={
                  hasFilters ? "No matching users" : "No users registered yet"
                }
                description={
                  hasFilters
                    ? "No registered users match your current search or role filter."
                    : isDevMode
                      ? "Use Register New User above to add development test accounts. Backend user storage is not connected yet."
                      : "Backend user management API is not connected yet."
                }
                action={
                  hasFilters ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onClearFilters}
                      className="mt-1 h-9 px-4"
                    >
                      Clear filters
                    </Button>
                  ) : null
                }
              />
            ) : (
              users.map((user) => {
                const isCurrentUser =
                  Boolean(currentUserId) && user.id === currentUserId;
                return (
                  <tr
                    key={user.id}
                    className="transition-colors hover:bg-muted/40"
                  >
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                        {user.loginId}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium text-foreground">
                      <span className="inline-flex items-center gap-2">
                        {user.fullName}
                        {isCurrentUser ? (
                          <Badge
                            variant="outline"
                            className="rounded-md px-1.5 py-0 text-[10px] font-medium text-muted-foreground"
                          >
                            You
                          </Badge>
                        ) : null}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                      {user.email}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {user.roles.map((roleId) => (
                          <Badge
                            key={roleId}
                            variant="secondary"
                            className="whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium"
                          >
                            {ROLES[roleId]?.label ?? roleId}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                      {getBranchScopeLabel(user)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <ActiveStatusBadge
                        inactiveLabel="Disabled"
                        isActive={user.isActive}
                      />
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => onView(user)}
                          aria-label={`View ${user.fullName}`}
                          title="View details"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Eye aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => onEdit(user)}
                          aria-label={`Edit ${user.fullName}`}
                          title="Edit user"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => onResetPassword(user)}
                          aria-label={`Reset password for ${user.fullName}`}
                          title="Reset password"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <KeyRound aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isCurrentUser && user.isActive}
                          onClick={() => onToggleActive(user)}
                          aria-label={
                            isCurrentUser && user.isActive
                              ? "Cannot deactivate your own account"
                              : user.isActive
                                ? `Deactivate ${user.fullName}`
                                : `Activate ${user.fullName}`
                          }
                          title={
                            isCurrentUser && user.isActive
                              ? "You cannot deactivate your own account"
                              : user.isActive
                                ? "Deactivate user"
                                : "Activate user"
                          }
                          className={cn(
                            user.isActive
                              ? "text-muted-foreground hover:text-destructive"
                              : "text-muted-foreground hover:text-success",
                          )}
                        >
                          {user.isActive ? (
                            <UserX aria-hidden="true" />
                          ) : (
                            <UserCheck aria-hidden="true" />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalFiltered > pageSize ? (
        <div className="flex items-center justify-between gap-3 border-t bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
          <span className="tabular-nums">
            Showing {(page - 1) * pageSize + 1}–
            {Math.min(page * pageSize, totalFiltered)} of {totalFiltered} users
          </span>
          <TablePagination
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
            variant="compact"
          />
        </div>
      ) : null}
    </>
  );
}
