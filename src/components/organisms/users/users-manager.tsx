"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Eye, Search, SearchX, UserPlus, Users, X } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button, buttonVariants } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import { Separator } from "@/components/atoms/separator";
import { ROLES, ROLE_LIST } from "@/constants/rbac";
import { cn } from "@/lib/utils";
import type { ManagedUser } from "@/services/users/user-management.service";
import type { RoleId } from "@/types/rbac/rbac.types";

const filterSelectCls =
  "h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-52";

function formatCreatedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getBranchScopeLabel(user: ManagedUser): string {
  if (user.authorizedBranchIds.length > 0) {
    return user.authorizedBranchIds.join(", ");
  }
  return user.branchId ?? "—";
}

export function UsersManager({
  users,
  isDevMode,
}: {
  users: ManagedUser[];
  isDevMode: boolean;
}) {
  const [query, setQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<"all" | RoleId>("all");
  const [viewing, setViewing] = useState<ManagedUser | null>(null);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((user) => {
      if (selectedRole !== "all" && !user.roles.includes(selectedRole)) {
        return false;
      }
      if (!q) return true;
      return (
        user.fullName.toLowerCase().includes(q) ||
        user.loginId.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q)
      );
    });
  }, [users, query, selectedRole]);

  const hasFilters = query.trim() !== "" || selectedRole !== "all";

  return (
    <div className="space-y-component">
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Registered Users
            </h2>
            <Badge
              variant="secondary"
              className="rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums"
            >
              {filteredUsers.length}{" "}
              {filteredUsers.length === 1 ? "user" : "users"}
            </Badge>
            {isDevMode ? (
              <Badge
                variant="outline"
                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                Development data (in-memory)
              </Badge>
            ) : null}
          </div>

          <Link
            href="/settings/users/register"
            className={cn(
              buttonVariants({ variant: "default", size: "sm" }),
              "h-9 self-start px-3.5 sm:self-auto",
            )}
          >
            <UserPlus aria-hidden="true" />
            Register New User
          </Link>
        </div>

        <div className="flex flex-col gap-2.5 border-b bg-muted/30 px-4 py-2.5 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, Login ID, or email..."
              aria-label="Search users"
              className={cn("h-9 bg-card pl-9", query ? "pr-8" : "pr-3")}
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedRole}
              onChange={(event) =>
                setSelectedRole(event.target.value as "all" | RoleId)
              }
              aria-label="Filter by role"
              className={filterSelectCls}
            >
              <option value="all">All roles</option>
              {ROLE_LIST.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.label}
                </option>
              ))}
            </select>

            {hasFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setSelectedRole("all");
                }}
                className="h-9 shrink-0 text-muted-foreground hover:text-foreground"
              >
                Clear
              </Button>
            ) : null}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table aria-label="Registered users list" className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {["Login ID", "Full Name", "Email", "Roles", "Branch Scope"].map(
                  (header) => (
                    <th
                      key={header}
                      scope="col"
                      className="whitespace-nowrap px-4 py-2.5"
                    >
                      {header}
                    </th>
                  ),
                )}
                <th
                  scope="col"
                  className="whitespace-nowrap px-4 py-2.5 text-right"
                >
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center">
                    <div className="mx-auto flex max-w-xs flex-col items-center gap-2.5">
                      <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
                        {hasFilters ? (
                          <SearchX className="size-5" aria-hidden="true" />
                        ) : (
                          <Users className="size-5" aria-hidden="true" />
                        )}
                      </span>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">
                          {hasFilters
                            ? "No matching users"
                            : "No users registered yet"}
                        </p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {hasFilters
                            ? "No registered users match your current search or role filter."
                            : isDevMode
                              ? "Use Register New User above to add development test accounts. Backend user storage is not connected yet."
                              : "Backend user management API is not connected yet."}
                        </p>
                      </div>
                      {hasFilters ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setQuery("");
                            setSelectedRole("all");
                          }}
                          className="mt-1 h-9 px-4"
                        >
                          Clear filters
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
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
                      {user.fullName}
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
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setViewing(user)}
                        aria-label={`View ${user.fullName}`}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Eye aria-hidden="true" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {viewing ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setViewing(null);
          }}
        >
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{viewing.fullName}</DialogTitle>
              <DialogDescription>
                Login ID: {viewing.loginId}
              </DialogDescription>
            </DialogHeader>
            <Separator />
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="break-all text-right font-medium text-foreground">
                  {viewing.email}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Mobile</dt>
                <dd className="tabular-nums font-medium text-foreground">
                  {viewing.mobileNumber}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Branch Scope</dt>
                <dd className="text-right font-medium text-foreground">
                  {getBranchScopeLabel(viewing)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Created</dt>
                <dd className="tabular-nums font-medium text-foreground">
                  {formatCreatedDate(viewing.createdAt)}
                </dd>
              </div>
              <div className="space-y-1.5">
                <dt className="text-muted-foreground">Assigned Roles</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {viewing.roles.map((roleId) => (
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
            </dl>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
