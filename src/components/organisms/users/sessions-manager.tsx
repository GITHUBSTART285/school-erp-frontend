"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Info,
  KeyRound,
  LogOut,
  X,
} from "lucide-react";

import { revokeSessionAction } from "@/app/(dashboard)/settings/sessions/actions";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import { ROLES } from "@/constants/rbac";
import type { DevSessionSummary } from "@/services/dev/dev-auth.store";

function formatTimestamp(iso: string): string {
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

export function SessionsManager({
  sessions,
}: {
  sessions: DevSessionSummary[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [revoking, setRevoking] = useState<DevSessionSummary | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const submittingRef = useRef(false);

  function handleConfirmRevoke() {
    if (!revoking || submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    const target = revoking;
    startTransition(async () => {
      try {
        const res = await revokeSessionAction(target.sessionId);
        if (res.ok) {
          setRevoking(null);
          setNotice(res.message);
          router.refresh();
          return;
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not revoke session. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <div className="space-y-component">
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground"
      >
        <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
        <p>
          Raw session tokens are never exposed. Device/IP metadata requires backend session persistence via Spring Boot.
        </p>
      </div>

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
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <KeyRound className="size-4 text-muted-foreground" aria-hidden="true" />
            <h2 className="text-sm font-semibold">Active Sessions</h2>
            <Badge variant="secondary" className="text-[11px] tabular-nums">
              {sessions.length}
            </Badge>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table aria-label="Active user sessions" className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="whitespace-nowrap px-4 py-2.5">User</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5">Role</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5">Branch</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5">Session Ref</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5">Expires (IST)</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-muted-foreground">
                    No active sessions found.
                  </td>
                </tr>
              ) : (
                sessions.map((session) => (
                  <tr key={session.sessionId} className="hover:bg-muted/40">
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">
                          {session.fullName}
                        </span>
                        {session.isCurrent ? (
                          <Badge variant="outline" className="text-[10px]">
                            Current
                          </Badge>
                        ) : null}
                      </div>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {session.loginId}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <Badge variant="secondary" className="text-[11px] font-medium">
                        {session.roles[0]
                          ? (ROLES[session.roles[0]]?.label ?? session.roles[0])
                          : "—"}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                      {session.branchId ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-muted-foreground">
                      {session.sessionId}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs tabular-nums text-muted-foreground">
                      {formatTimestamp(session.expiresAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={session.isCurrent}
                        title={
                          session.isCurrent
                            ? "Use Logout in the header to end your current session"
                            : "Revoke session"
                        }
                        onClick={() => {
                          setServerError(null);
                          setRevoking(session);
                        }}
                        className="h-8 gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                      >
                        <LogOut className="size-3.5" aria-hidden="true" />
                        Revoke
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {revoking ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !pending) setRevoking(null);
          }}
        >
          <DialogContent showCloseButton={!pending} className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Revoke Session</DialogTitle>
              <DialogDescription>
                End session <span className="font-mono">{revoking.sessionId}</span> for{" "}
                <strong>{revoking.fullName}</strong> ({revoking.loginId})? They will need to sign in again.
              </DialogDescription>
            </DialogHeader>
            {serverError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {serverError}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => setRevoking(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={pending}
                onClick={handleConfirmRevoke}
              >
                {pending ? "Revoking..." : "Revoke session"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
