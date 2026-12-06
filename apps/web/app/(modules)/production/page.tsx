"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Row = {
  id: string;
  order_ref: string;
  product_service: string;
  quantity: string | null;
  status: string | null;
  planned_date: string | null;
  clause_code: string | null;
};

const STATUSES = ["planned", "in_progress", "released", "held"];

export default function ProductionPage() {
  const { standard } = useStandard();
  const { data, reload } = useList<Row>(`/v1/production-orders?standard=${encodeURIComponent(standard)}`);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rows = data.filter(
    (r) =>
      r.order_ref.toLowerCase().includes(q.toLowerCase()) ||
      r.product_service.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div>
      <PageHeader
        title="Production & Service Provision"
        subtitle={`Plan, execute and control production and service provision activities (${standard} §8.5).`}
        actions={
          <PrimaryButton color="blue" onClick={() => setOpen(true)}>
            + New Order
          </PrimaryButton>
        }
      />
      <div className="mb-3">
        <input className={`${inputClass} max-w-xs`} placeholder="Search order or product..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {rows.length === 0 ? (
        <EmptyState icon="🏭" label="No production orders yet." />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-800 text-white">
              <tr>
                {["Order", "Product / Service", "Qty", "Status", "Planned", "Clause"].map((h) => (
                  <th key={h} className="px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{r.order_ref}</td>
                  <td className="px-4 py-3">{r.product_service}</td>
                  <td className="px-4 py-3">{r.quantity}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium">{r.status}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{r.planned_date}</td>
                  <td className="px-4 py-3">{r.clause_code}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={open} title="New Production Order" onClose={() => setOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            await api("/v1/production-orders", {
              method: "POST",
              body: JSON.stringify({
                order_ref: fd.get("order_ref"),
                product_service: fd.get("product_service"),
                quantity: fd.get("quantity") || null,
                planned_date: fd.get("planned_date") || null,
                status: fd.get("status"),
                identification: fd.get("identification") || null,
                preservation: fd.get("preservation") || null,
                clause_code: fd.get("clause") || null,
                standard_code: standard,
              }),
            });
            setOpen(false);
            reload();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Order reference">
              <input name="order_ref" required className={inputClass} placeholder="WO-1001" />
            </Field>
            <Field label="Product / service">
              <input name="product_service" required className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Quantity">
              <input name="quantity" className={inputClass} placeholder="500 units" />
            </Field>
            <Field label="Planned date">
              <input name="planned_date" type="date" className={inputClass} />
            </Field>
            <Field label="Status">
              <select name="status" className={inputClass} defaultValue="planned">
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s.replace("_", " ")}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Identification / traceability">
            <input name="identification" className={inputClass} placeholder="Batch/lot or serial marking" />
          </Field>
          <Field label="Preservation method">
            <input name="preservation" className={inputClass} placeholder="Packaging, storage conditions" />
          </Field>
          <Field label="Clause">
            <input name="clause" className={inputClass} placeholder="8.5.1" />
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
