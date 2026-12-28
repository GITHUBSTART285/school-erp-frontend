"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  Search,
  SearchX,
  UserPlus,
  X,
} from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button, buttonVariants } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import { cn } from "@/lib/utils";
import {
  CLASS_NAMES,
  DEMO_BRANCHES,
  ENQUIRY_STATUSES,
  ENQUIRY_TYPES,
  ENTRANCE_STATUSES,
  getTodayIsoDate,
} from "@/schemas/admissions/admission.schema";
import type { AdmissionPage } from "@/services/admissions/admissions.service";
import type {
  AdmissionBranch,
  AdmissionEnquiry,
  EnquiryStatus,
  EnquiryType,
  EntranceStatus,
} from "@/types/admissions/admission.types";
import { AdmissionFormDialog } from "./admission-form-dialog";
import {
  AdmissionStatusBadge,
  EntranceStatusBadge,
} from "@/components/molecules/admissions/admission-status-badge";

const filterSelectCls =
  "h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-40";

const subscribe = () => () => {};
const getTodaySnapshot = () => getTodayIsoDate();
const getServerTodaySnapshot = () => null;

function getLatestReminder(item: AdmissionEnquiry): string | null {
  const status: EnquiryStatus = item.status ?? "New";
  if (status === "Not interested") return null;
  return (
    item.followUps?.find((entry) => Boolean(entry.nextReminderDate))
      ?.nextReminderDate ?? null
  );
}

export function AdmissionsManager({ data }: { data: AdmissionPage }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [navPending, startNav] = useTransition();
  const todayIst = useSyncExternalStore(
    subscribe,
    getTodaySnapshot,
    getServerTodaySnapshot,
  );

  const paramsString = params.toString();
  const currentQ = params.get("q") ?? "";
  const rawBranch = params.get("branch");
  const currentBranch =
    rawBranch && DEMO_BRANCHES.includes(rawBranch as AdmissionBranch)
      ? rawBranch
      : "all";
  const rawType = params.get("type");
  const currentType =
    rawType && ENQUIRY_TYPES.includes(rawType as EnquiryType) ? rawType : "all";
  const rawClass = params.get("class");
  const currentClass =
    rawClass && CLASS_NAMES.includes(rawClass) ? rawClass : "all";
  const rawStatus = params.get("status");
  const currentStatus =
    rawStatus && ENQUIRY_STATUSES.includes(rawStatus as EnquiryStatus)
      ? rawStatus
      : "all";
  const rawEntrance = params.get("entrance");
  const currentEntrance =
    rawEntrance && ENTRANCE_STATUSES.includes(rawEntrance as EntranceStatus)
      ? rawEntrance
      : "all";

  const [q, setQ] = useState(currentQ);
  const [prevUrlQ, setPrevUrlQ] = useState(currentQ);
  const [lastSubmittedQ, setLastSubmittedQ] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdmissionEnquiry | null>(null);

  if (currentQ !== prevUrlQ) {
    setPrevUrlQ(currentQ);
    if (currentQ === lastSubmittedQ) {
      setLastSubmittedQ(null);
    } else {
      setQ(currentQ);
    }
  }

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(paramsString);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === "" || value === "all") next.delete(key);
        else next.set(key, value);
      }
      const qs = next.toString();
      startNav(() => router.replace(qs ? `${pathname}?${qs}` : pathname));
    },
    [paramsString, pathname, router],
  );

  useEffect(() => {
    if (q === currentQ) return;
    const timer = setTimeout(() => {
      setLastSubmittedQ(q);
      updateParams({ q, page: null });
    }, 300);
    return () => clearTimeout(timer);
  }, [q, currentQ, updateParams]);

  function openAdd() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(enquiry: AdmissionEnquiry) {
    setEditing(enquiry);
    setDialogOpen(true);
  }

  function clearFilters() {
    setLastSubmittedQ("");
    setQ("");
    updateParams({
      q: null,
      branch: null,
      type: null,
      class: null,
      status: null,
      entrance: null,
      page: null,
    });
  }

  const hasFilters =
    currentQ.trim() !== "" ||
    currentBranch !== "all" ||
    currentType !== "all" ||
    currentClass !== "all" ||
    currentStatus !== "all" ||
    currentEntrance !== "all";

  const totalPages = Math.max(1, data.totalPages);
  const currentPage = Math.min(Math.max(1, data.page), totalPages);
  const from = data.total === 0 ? 0 : (currentPage - 1) * data.pageSize + 1;
  const to =
    data.total === 0 ? 0 : Math.min(currentPage * data.pageSize, data.total);

  return (
    <div className="space-y-component">
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Admission Enquiries
            </h2>
            <Badge
              variant="secondary"
              className="rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums"
            >
              {data.total.toLocaleString("en-IN")}{" "}
              {data.total === 1 ? "record" : "records"}
            </Badge>
            {currentBranch !== "all" ? (
              <Badge
                variant="outline"
                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                {currentBranch}
              </Badge>
            ) : null}
            {currentType !== "all" ? (
              <Badge
                variant="outline"
                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                {currentType}
              </Badge>
            ) : null}
            {currentClass !== "all" ? (
              <Badge
                variant="outline"
                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                {currentClass}
              </Badge>
            ) : null}
            {currentStatus !== "all" ? (
              <Badge
                variant="outline"
                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                {currentStatus}
              </Badge>
            ) : null}
            {currentEntrance !== "all" ? (
              <Badge
                variant="outline"
                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                Entrance: {currentEntrance}
              </Badge>
            ) : null}
          </div>

          <Button onClick={openAdd} size="sm" className="h-9 self-start px-3.5 sm:self-auto">
            <Plus aria-hidden="true" />
            Add enquiry
          </Button>
        </div>

        <div className="flex flex-col gap-2.5 border-b bg-muted/30 px-4 py-2.5 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1 xl:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search enq. no, child, parent, phone..."
              aria-label="Search enquiries"
              className={cn("h-9 bg-card pl-9", q ? "pr-8" : "pr-3")}
            />
            {q ? (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setLastSubmittedQ("");
                  updateParams({ q: null, page: null });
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
              value={currentBranch}
              onChange={(e) => updateParams({ branch: e.target.value, page: null })}
              aria-label="Filter by branch"
              className={filterSelectCls}
            >
              <option value="all">All branches</option>
              {DEMO_BRANCHES.map((branch) => (
                <option key={branch} value={branch}>
                  {branch}
                </option>
              ))}
            </select>

            <select
              value={currentType}
              onChange={(e) => updateParams({ type: e.target.value, page: null })}
              aria-label="Filter by enquiry type"
              className={filterSelectCls}
            >
              <option value="all">All types</option>
              {ENQUIRY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <select
              value={currentClass}
              onChange={(e) => updateParams({ class: e.target.value, page: null })}
              aria-label="Filter by target class"
              className={filterSelectCls}
            >
              <option value="all">All classes</option>
              {CLASS_NAMES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={currentStatus}
              onChange={(e) => updateParams({ status: e.target.value, page: null })}
              aria-label="Filter by status"
              className={filterSelectCls}
            >
              <option value="all">All statuses</option>
              {ENQUIRY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <select
              value={currentEntrance}
              onChange={(e) => updateParams({ entrance: e.target.value, page: null })}
              aria-label="Filter by entrance status"
              className={filterSelectCls}
            >
              <option value="all">All entrance</option>
              {ENTRANCE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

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

        <div className={cn("overflow-x-auto transition-opacity", navPending && "opacity-60")}>
          <table aria-label="Admission enquiries list" className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {[
                  "Enq. No",
                  "Child Name",
                  "Branch",
                  "Type",
                  "Target Class",
                  "Status",
                  "Entrance",
                  "Reminder",
                  "Parent",
                  "Phone",
                  "Source",
                  "Counselor",
                ].map((h) => (
                  <th key={h} scope="col" className="whitespace-nowrap px-4 py-2.5">
                    {h}
                  </th>
                ))}
                <th scope="col" className="whitespace-nowrap px-4 py-2.5 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-4 py-8 text-center">
                    <div className="mx-auto flex max-w-xs flex-col items-center gap-2.5">
                      <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
                        {hasFilters ? (
                          <SearchX className="size-5" aria-hidden="true" />
                        ) : (
                          <UserPlus className="size-5" aria-hidden="true" />
                        )}
                      </span>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">
                          {hasFilters ? "No matching enquiries" : "No enquiries found"}
                        </p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {hasFilters
                            ? "No enquiries match your current search or filters."
                            : "Use the Add enquiry button above to create the first record."}
                        </p>
                      </div>
                      {hasFilters ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={clearFilters}
                          className="mt-1 h-9 px-4"
                        >
                          Clear filters
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : (
                data.items.map((item) => {
                  const latestReminder = getLatestReminder(item);
                  const isOverdue = Boolean(
                    todayIst && latestReminder && latestReminder < todayIst,
                  );
                  const isToday = Boolean(
                    todayIst && latestReminder && latestReminder === todayIst,
                  );

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-muted/40"
                    >
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                          {item.enquiryNo}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Link
                          href={`/admissions/${encodeURIComponent(item.id)}`}
                          className="font-medium text-link underline-offset-2 hover:text-link-hover hover:underline"
                        >
                          {item.childName}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {item.branch}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge
                          variant="secondary"
                          className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                        >
                          {item.enquiryType}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <span className="rounded-md border bg-secondary/60 px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                          {item.targetClass}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <AdmissionStatusBadge status={item.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <EntranceStatusBadge status={item.entranceStatus} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {latestReminder ? (
                          isOverdue ? (
                            <Badge className="bg-destructive/10 font-semibold tabular-nums text-destructive">
                              {latestReminder} · Overdue
                            </Badge>
                          ) : isToday ? (
                            <Badge className="bg-warning/10 font-semibold tabular-nums text-warning">
                              {latestReminder} · Today
                            </Badge>
                          ) : (
                            <span className="tabular-nums text-muted-foreground">
                              {latestReminder}
                            </span>
                          )
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-foreground">
                        {item.parentName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-muted-foreground">
                        {item.phone}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {item.leadSource}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {item.assignedCounselor}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <div className="flex items-center justify-end gap-0.5">
                          <Link
                            href={`/admissions/${encodeURIComponent(item.id)}`}
                            aria-label={`View ${item.childName}`}
                            className={cn(
                              buttonVariants({
                                variant: "ghost",
                                size: "icon-sm",
                              }),
                              "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            <Eye aria-hidden="true" />
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.childName}`}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <Pencil aria-hidden="true" />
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

        <div className="flex flex-col gap-2.5 border-t bg-muted/20 px-4 py-2.5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p aria-live="polite" className="text-xs sm:text-sm">
            {data.total === 0 ? (
              hasFilters ? (
                "0 matching enquiries"
              ) : (
                "No enquiries to display"
              )
            ) : (
              <>
                Showing <span className="font-medium text-foreground">{from}</span>–
                <span className="font-medium text-foreground">{to}</span> of{" "}
                <span className="font-medium text-foreground">
                  {data.total.toLocaleString("en-IN")}
                </span>{" "}
                {data.total === 1 ? "enquiry" : "enquiries"}
              </>
            )}
          </p>
          {data.total > 0 ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  updateParams({ page: String(Math.max(1, currentPage - 1)) })
                }
                disabled={navPending || currentPage <= 1}
                aria-label="Previous page"
              >
                <ChevronLeft aria-hidden="true" />
                <span className="hidden sm:inline">Previous</span>
              </Button>
              <span className="rounded-md border bg-card px-2.5 py-1 text-xs font-medium tabular-nums text-foreground">
                {currentPage} / {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  updateParams({
                    page: String(Math.min(totalPages, currentPage + 1)),
                  })
                }
                disabled={navPending || currentPage >= totalPages}
                aria-label="Next page"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          ) : null}
        </div>
      </Card>

      {dialogOpen ? (
        <AdmissionFormDialog
          key={editing?.id ?? "new"}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          enquiry={editing}
        />
      ) : null}
    </div>
  );
}
