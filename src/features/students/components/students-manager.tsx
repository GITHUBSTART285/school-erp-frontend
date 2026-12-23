"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/atoms/button";
import { deleteStudentAction } from "@/app/(dashboard)/students/actions";
import { CLASS_NAMES } from "@/features/students/schemas/student.schema";
import type { StudentPage } from "@/features/students/services/students.service";
import type { Student } from "@/features/students/types/student.types";
import { StudentFormDialog } from "./student-form-dialog";

export function StudentsManager({ data }: { data: StudentPage }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [navPending, startNav] = useTransition();
  const [delPending, startDelete] = useTransition();

  const currentQ = params.get("q") ?? "";
  const currentClass = params.get("class") ?? "all";

  const [q, setQ] = useState(currentQ);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [error, setError] = useState<string | null>(null);

  function updateParams(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "" || value === "all") next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    startNav(() => router.replace(qs ? `${pathname}?${qs}` : pathname));
  }

  useEffect(() => {
    if (q === currentQ) return;
    const t = setTimeout(() => updateParams({ q, page: null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  function openAdd() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(s: Student) {
    setEditing(s);
    setDialogOpen(true);
  }

  function onDelete(s: Student) {
    if (!window.confirm(`Delete ${s.name}? This cannot be undone.`)) return;
    setError(null);
    startDelete(async () => {
      const res = await deleteStudentAction(s.id);
      if (!res.ok) setError(res.message);
    });
  }

  const from = data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const to = Math.min(data.page * data.pageSize, data.total);

  return (
    <div className="rounded-2xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center gap-3 border-b p-4">
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, adm. no, guardian..."
            aria-label="Search students"
            className="h-9 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>
        <select
          value={currentClass}
          onChange={(e) => updateParams({ class: e.target.value, page: null })}
          aria-label="Filter by class"
          className="h-9 rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/40"
        >
          <option value="all">All classes</option>
          {CLASS_NAMES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <Button onClick={openAdd} className="ml-auto">
          <Plus className="size-4" />
          Add student
        </Button>
      </div>

      {error ? (
        <p role="alert" className="mx-4 mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <div className={`overflow-x-auto transition-opacity ${navPending ? "opacity-60" : ""}`}>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs uppercase tracking-wide text-muted-foreground">
              {["Adm. No", "Name", "Class", "Gender", "Guardian", "Phone", "Status", ""].map((h) => (
                <th key={h || "actions"} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.items.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                  No students found
                </td>
              </tr>
            ) : (
              data.items.map((s) => (
                <tr key={s.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="px-4 py-3">{s.admissionNo}</td>
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3">
                    {s.className}-{s.section}
                  </td>
                  <td className="px-4 py-3">{s.gender}</td>
                  <td className="px-4 py-3">{s.guardian}</td>
                  <td className="px-4 py-3">{s.phone}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        s.status === "active" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                      }`}
                    >
                      {s.status === "active" ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        aria-label={`Edit ${s.name}`}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(s)}
                        disabled={delPending}
                        aria-label={`Delete ${s.name}`}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between p-4 text-sm text-muted-foreground">
        <p>
          {from}-{to} of {data.total}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateParams({ page: String(data.page - 1) })}
            disabled={data.page <= 1}
            aria-label="Previous page"
            className="rounded-lg border p-1.5 disabled:opacity-40"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span>
            {data.page} / {data.totalPages}
          </span>
          <button
            type="button"
            onClick={() => updateParams({ page: String(data.page + 1) })}
            disabled={data.page >= data.totalPages}
            aria-label="Next page"
            className="rounded-lg border p-1.5 disabled:opacity-40"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {dialogOpen ? (
        <StudentFormDialog
          key={editing?.id ?? "new"}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          student={editing}
        />
      ) : null}
    </div>
  );
}

