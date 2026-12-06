"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Row = {
  id: string;
  release_ref: string;
  item_ref: string;
  decision: string | null;
  released_by: string | null;
  release_date: string | null;
  clause_code: string | null;
};

const DECISIONS = ["released", "conditional", "rejected"];

export default function ReleasesPage() {
  const { standard } = useStandard();
  const { data, reload } = useList<Row>(`/v1/releases?standard=${encodeURIComponent(standard)}`);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rows = data.filter(
    (r) =>
      r.release_ref.toLowerCase().includes(q.toLowerCase()) ||
      r.item_ref.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div>
      <PageHeader
        title="Release of Products & Services"
        subtitle={`Verify outputs against acceptance criteria before release (${standard} §8.6).`}
        actions={
          <PrimaryButton color="blue" onClick={() => setOpen(true)}>
            + Record Release
          </PrimaryButton>
        }
      />
      <div className="mb-3">
        <input className={`${inputClass} max-w-xs`} placeholder="Search release or item..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {rows.length === 0 ? (
        <EmptyState icon="✅" label="No release records yet." />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-800 text-white">
              <tr>
                {["Release", "Item", "Decision", "Released By", "Date", "Clause"].map((h) => (
                  <th key={h} className="px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{r.release_ref}</td>
                  <td className="px-4 py-3">{r.item_ref}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        r.decision === "released"
                          ? "bg-green-100 text-green-700"
                          : r.decision === "conditional"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-red-100 text-red-700"
                      }`}
                    >
                      {r.decision}
                    </span>
                  </td>
                  <td className="px-4 py-3">{r.released_by}</td>
                  <td className="px-4 py-3 text-slate-500">{r.release_date}</td>
                  <td className="px-4 py-3">{r.clause_code}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={open} title="Record Release" onClose={() => setOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            await api("/v1/releases", {
              method: "POST",
              body: JSON.stringify({
                release_ref: fd.get("release_ref"),
                item_ref: fd.get("item_ref"),
                criteria: fd.get("criteria") || null,
                decision: fd.get("decision"),
                released_by: fd.get("released_by") || null,
                release_date: fd.get("release_date") || null,
                clause_code: fd.get("clause") || null,
                standard_code: standard,
              }),
            });
            setOpen(false);
            reload();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Release reference">
              <input name="release_ref" required className={inputClass} placeholder="REL-1001" />
            </Field>
            <Field label="Item / batch">
              <input name="item_ref" required className={inputClass} placeholder="LOT-2026-041" />
            </Field>
          </div>
          <Field label="Acceptance criteria met">
            <textarea name="criteria" className={inputClass} rows={2} placeholder="Inspections, tests and approvals performed before release" />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Decision">
              <select name="decision" className={inputClass} defaultValue="released">
                {DECISIONS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </Field>
            <Field label="Released by">
              <input name="released_by" className={inputClass} placeholder="Name / role" />
            </Field>
            <Field label="Release date">
              <input name="release_date" type="date" className={inputClass} />
            </Field>
          </div>
          <Field label="Clause">
            <input name="clause" className={inputClass} placeholder="8.6" />
          </Field>
          <div className="flex justify-end gap-2">
            <GhostButton onClick={() => setOpen(false)}>Cancel</GhostButton>
            <PrimaryButton type="submit" color="blue">Save</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
