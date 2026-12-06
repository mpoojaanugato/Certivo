"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Row = {
  id: string;
  customer: string;
  ref: string | null;
  description: string | null;
  status: string | null;
  clause_code: string | null;
};

const STATUSES = ["determined", "in_review", "confirmed", "changed"];

export default function CustomerRequirementsPage() {
  const { standard } = useStandard();
  const { data, reload } = useList<Row>(`/v1/customer-requirements?standard=${encodeURIComponent(standard)}`);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rows = data.filter(
    (r) =>
      r.customer.toLowerCase().includes(q.toLowerCase()) ||
      (r.ref || "").toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div>
      <PageHeader
        title="Customer Requirements"
        subtitle={`Determine, review and manage changes to product/service requirements (${standard} §8.2).`}
        actions={
          <PrimaryButton color="blue" onClick={() => setOpen(true)}>
            + Add Requirement
          </PrimaryButton>
        }
      />
      <div className="mb-3">
        <input className={`${inputClass} max-w-xs`} placeholder="Search customer or ref..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {rows.length === 0 ? (
        <EmptyState icon="📋" label="No customer requirements recorded yet." />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-800 text-white">
              <tr>
                {["Customer", "Ref", "Description", "Clause", "Status"].map((h) => (
                  <th key={h} className="px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{r.customer}</td>
                  <td className="px-4 py-3">{r.ref}</td>
                  <td className="px-4 py-3 text-slate-600">{r.description}</td>
                  <td className="px-4 py-3">{r.clause_code}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium">{r.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={open} title="Add Customer Requirement" onClose={() => setOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            await api("/v1/customer-requirements", {
              method: "POST",
              body: JSON.stringify({
                customer: fd.get("customer"),
                ref: fd.get("ref") || null,
                description: fd.get("description") || null,
                status: fd.get("status"),
                clause_code: fd.get("clause") || null,
                standard_code: standard,
              }),
            });
            setOpen(false);
            reload();
          }}
        >
          <Field label="Customer">
            <input name="customer" required className={inputClass} />
          </Field>
          <Field label="Requirement reference">
            <input name="ref" className={inputClass} placeholder="PO-1234 / RFQ section" />
          </Field>
          <Field label="Description">
            <textarea name="description" className={inputClass} rows={3} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Clause">
              <input name="clause" className={inputClass} placeholder="8.2.2" />
            </Field>
            <Field label="Status">
              <select name="status" className={inputClass} defaultValue="determined">
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s.replace("_", " ")}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <GhostButton onClick={() => setOpen(false)}>Cancel</GhostButton>
            <PrimaryButton type="submit" color="blue">Save</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
