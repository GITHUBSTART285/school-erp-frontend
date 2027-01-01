"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Search, UserPlus, X } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button, buttonVariants } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import { ROLE_LIST } from "@/constants/rbac";
import { nativeSelectClassName } from "@/lib/native-select";
import { cn } from "@/lib/utils";
import type { BranchRef, RoleId } from "@/types/rbac/rbac.types";
import type {
  AssignableRegionOption,
  LinkableStudentOption,
  ManagedUser,
} from "@/types/users/user-management.types";
import { EditUserDialog } from "./edit-user-dialog";
import { ResetPasswordDialog } from "./reset-password-dialog";
import { ToggleUserActiveDialog } from "./toggle-user-active-dialog";
import { UsersTable, getBranchScopeLabel } from "./users-table";
import { ViewUserDialog } from "./view-user-dialog";

const PAGE_SIZE = 10;

const filterSelectCls = nativeSelectClassName(
  { variant: "filter" },
  "sm:w-44",
);

export function UsersManager({
  users,
  branches,
  linkableStudents = [],
  assignableRegions = [],
  currentUserId,
  isDevMode,
}: {
  users: ManagedUser[];
  branches: BranchRef[];
  linkableStudents?: readonly LinkableStudentOption[];
  assignableRegions?: readonly AssignableRegionOption[];
  currentUserId?: string;
  isDevMode: boolean;
}) {
  const studentsById = useMemo(
    () => new Map(linkableStudents.map((student) => [student.id, student])),
    [linkableStudents],
  );
  const regionsById = useMemo(
    () => new Map(assignableRegions.map((region) => [region.id, region])),
    [assignableRegions],
  );
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<"all" | RoleId>("all");
  const [selectedStatus, setSelectedStatus] = useState<
    "all" | "active" | "disabled"
  >("all");
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<ManagedUser | null>(null);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [resettingPassword, setResettingPassword] =
    useState<ManagedUser | null>(null);
  const [togglingActive, setTogglingActive] = useState<ManagedUser | null>(
    null,
  );
  const [notice, setNotice] = useState<string | null>(null);

  const counts = useMemo(() => {
    const active = users.filter((u) => u.isActive).length;
    return {
      total: users.length,
      active,
      disabled: users.length - active,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((user) => {
      if (selectedRole !== "all" && !user.roles.includes(selectedRole)) {
        return false;
      }
      if (selectedStatus === "active" && !user.isActive) {
        return false;
      }
      if (selectedStatus === "disabled" && user.isActive) {
        return false;
      }
      if (selectedBranch !== "all") {
        const matchesBranch =
          user.branchId === selectedBranch ||
          user.authorizedBranchIds.includes(selectedBranch);
        if (!matchesBranch) return false;
      }
      if (!q) return true;
      return (
        user.fullName.toLowerCase().includes(q) ||
        user.loginId.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q)
      );
    });
  }, [users, query, selectedRole, selectedStatus, selectedBranch]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredUsers.slice(start, start + PAGE_SIZE);
  }, [filteredUsers, safePage]);

  const hasFilters =
    query.trim() !== "" ||
    selectedRole !== "all" ||
    selectedStatus !== "all" ||
    selectedBranch !== "all";

  function clearFilters() {
    setQuery("");
    setSelectedRole("all");
    setSelectedStatus("all");
    setSelectedBranch("all");
    setPage(1);
  }

  function handleActionSuccess(message: string) {
    setEditing(null);
    setResettingPassword(null);
    setTogglingActive(null);
    setNotice(message);
    router.refresh();
  }

  return (
    <div className="space-y-component">
      {notice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-success/20 bg-success/10 px-3.5 py-2.5 text-sm text-success"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="rounded-sm p-0.5 hover:bg-success/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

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
              {counts.total} total
            </Badge>
            <Badge
              variant="outline"
              className="rounded-md border-transparent bg-success/10 px-2 py-0.5 text-[11px] font-medium tabular-nums text-success"
            >
              {counts.active} active
            </Badge>
            <Badge
              variant="outline"
              className="rounded-md border-transparent bg-destructive/10 px-2 py-0.5 text-[11px] font-medium tabular-nums text-destructive"
            >
              {counts.disabled} disabled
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
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search name, Login ID, or email..."
              aria-label="Search users"
              className={cn("h-9 bg-card pl-9", query ? "pr-8" : "pr-3")}
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                }}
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
              onChange={(event) => {
                setSelectedRole(event.target.value as "all" | RoleId);
                setPage(1);
              }}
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

            <select
              value={selectedStatus}
              onChange={(event) => {
                setSelectedStatus(
                  event.target.value as "all" | "active" | "disabled",
                );
                setPage(1);
              }}
              aria-label="Filter by status"
              className={filterSelectCls}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>

            {branches.length > 0 ? (
              <select
                value={selectedBranch}
                onChange={(event) => {
                  setSelectedBranch(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter by branch"
                className={filterSelectCls}
              >
                <option value="all">All branches</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            ) : null}

            {hasFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-9 shrink-0 text-muted-foreground hover:text-foreground"
              >
                Clear
              </Button>
            ) : null}
          </div>
        </div>

        <UsersTable
          users={paginatedUsers}
          totalFiltered={filteredUsers.length}
          page={safePage}
          pageSize={PAGE_SIZE}
          totalPages={totalPages}
          currentUserId={currentUserId}
          hasFilters={hasFilters}
          isDevMode={isDevMode}
          onClearFilters={clearFilters}
          onPageChange={setPage}
          onView={setViewing}
          onEdit={setEditing}
          onResetPassword={setResettingPassword}
          onToggleActive={setTogglingActive}
        />
      </Card>

      {viewing ? (
        <ViewUserDialog
          user={viewing}
          branchScopeLabel={getBranchScopeLabel(viewing)}
          studentsById={studentsById}
          regionsById={regionsById}
          onClose={() => setViewing(null)}
        />
      ) : null}

      {editing ? (
        <EditUserDialog
          user={editing}
          branches={branches}
          linkableStudents={linkableStudents}
          assignableRegions={assignableRegions}
          isCurrentUser={
            Boolean(currentUserId) && editing.id === currentUserId
          }
          onClose={() => setEditing(null)}
          onSuccess={handleActionSuccess}
        />
      ) : null}

      {resettingPassword ? (
        <ResetPasswordDialog
          user={resettingPassword}
          onClose={() => setResettingPassword(null)}
          onSuccess={handleActionSuccess}
        />
      ) : null}

      {togglingActive ? (
        <ToggleUserActiveDialog
          user={togglingActive}
          onClose={() => setTogglingActive(null)}
          onSuccess={handleActionSuccess}
        />
      ) : null}
    </div>
  );
}
