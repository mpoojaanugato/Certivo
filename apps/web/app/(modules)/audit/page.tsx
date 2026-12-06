"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Proc = {
  id: string;
  name: string;
  year: number;
  ncr_count: number;
  ofi_count: number;
  score: number | null;
  cells: Record<string, string>;
};

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const CYCLE = ["planned", "due", "overdue", "completed", "rescheduled"] as const;

export default function AuditPage() {
  const { standard } = useStandard();
  const [year, setYear] = useState(2026);
  const { data, reload } = useList<Proc>(`/v1/audit-processes?year=${year}`);
  const [name, setName] = useState("");
  const [tab, setTab] = useState<"matrix" | "reports">("matrix");

  return (
    <div>
      <PageHeader title="Audit Management" subtitle={`Audit matrix, report repository, and fillable templates (${standard} §9.2).`} />
      <div className="mb-4 inline-flex rounded-lg bg-slate-100 p-1 text-sm">
        <button className={`rounded-md px-3 py-1.5 ${tab === "matrix" ? "bg-white font-medium shadow-sm" : "text-slate-500"}`} onClick={() => setTab("matrix")}>
          Audit Matrix
        </button>
        <button className={`rounded-md px-3 py-1.5 ${tab === "reports" ? "bg-white font-medium shadow-sm" : "text-slate-500"}`} onClick={() => setTab("reports")}>
          Audit Reports
        </button>
      </div>
      <div className="mb-3 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">📄 DOCUMENT #: UC-DC-012</div>
      {tab === "reports" ? (
        <EmptyState label="Report repository is ready for attachments in the next iteration." />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <select className={`${inputClass} w-28`} value={year} onChange={(e) => setYear(Number(e.target.value))}>
              <option>2026</option>
              <option>2025</option>
            </select>
            <span className="text-sm text-slate-500">Overall Score: —</span>
            <input className={`${inputClass} max-w-xs`} placeholder="Add process..." value={name} onChange={(e) => setName(e.target.value)} />
            <PrimaryButton
              color="blue"
              onClick={async () => {
                if (!name.trim()) return;
                await api("/v1/audit-processes", { method: "POST", body: JSON.stringify({ year, name }) });
                setName("");
                reload();
              }}
            >
              + Add
            </PrimaryButton>
          </div>
          <div className="overflow-x-auto rounded-xl border bg-white">
            <table className="min-w-full text-center text-xs">
              <thead>
                <tr className="text-slate-500">
                  <th className="px-3 py-3 text-left">Processes / Activities</th>
                  {MONTHS.map((m) => (
                    <th key={m} className="px-2 py-3">
                      {m}
                    </th>
                  ))}
                  <th className="px-2 py-3">NCRs -10%</th>
                  <th className="px-2 py-3">OFIs -5%</th>
                  <th className="bg-slate-100 px-2 py-3">Total Score (%)</th>
                </tr>
              </thead>
              <tbody>
                {data.length === 0 ? (
                  <tr>
                    <td colSpan={16} className="py-10 text-slate-400">
                      No processes for {year}. Add one above.
                    </td>
                  </tr>
                ) : (
                  data.map((p) => (
                    <tr key={p.id} className="border-t">
                      <td className="px-3 py-2 text-left font-medium">{p.name}</td>
                      {MONTHS.map((_, i) => {
                        const month = i + 1;
                        const status = p.cells[String(month)] || p.cells[month as unknown as string];
                        return (
                          <td key={month}>
                            <button
                              className="h-7 w-7 rounded text-[10px] font-bold"
                              style={{ color: colorFor(status) }}
                              onClick={async () => {
                                const next = CYCLE[(CYCLE.indexOf((status as (typeof CYCLE)[number]) || "planned") + 1) % CYCLE.length];
                                await api(`/v1/audit-processes/${p.id}/cells`, {
                                  method: "POST",
                                  body: JSON.stringify({ month, status: next }),
                                });
                                reload();
                              }}
                            >
                              {glyph(status)}
                            </button>
                          </td>
                        );
                      })}
                      <td>{p.ncr_count}</td>
                      <td>{p.ofi_count}</td>
                      <td className="bg-slate-50">{p.score ?? "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between text-xs">
            <div className="flex gap-3 text-slate-600">
              <span>
                <b className="text-yellow-500">X</b> Planned
              </span>
              <span>
                <b className="text-orange-500">X</b> Due This Month
              </span>
              <span>
                <b className="text-red-500">X</b> Overdue
              </span>
              <span>
                <b className="text-emerald-600">C</b> Completed
              </span>
              <span>
                <b className="text-blue-600">R</b> Rescheduled
              </span>
            </div>
            <span className="rounded bg-amber-100 px-2 py-1 font-semibold text-amber-800">TARGET = 80%</span>
          </div>
        </>
      )}
    </div>
  );
}

function glyph(status?: string) {
  if (status === "completed") return "C";
  if (status === "rescheduled") return "R";
  if (status) return "X";
  return "";
}

function colorFor(status?: string) {
  if (status === "due") return "#f97316";
  if (status === "overdue") return "#ef4444";
  if (status === "completed") return "#059669";
  if (status === "rescheduled") return "#2563eb";
  if (status === "planned") return "#eab308";
  return "#cbd5e1";
}
