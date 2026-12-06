"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Supplier = {
  id: string;
  name: string;
  category: string | null;
  risk_level: string | null;
  due_diligence_status: string | null;
  commitment_status: string | null;
};

export default function SuppliersPage() {
  const { standard } = useStandard();
  const qms = standard.startsWith("ISO 9001");
  const { data, reload } = useList<Supplier>("/v1/suppliers");
  const [tab, setTab] = useState<"list" | "perf">("list");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rows = data.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <PageHeader
        title={qms ? "External Providers" : "Supplier Management"}
        subtitle={
          qms
            ? "Control of externally provided processes, products and services (ISO 9001 §8.4)."
            : "Manage approved business associates and track due diligence (ISO 37001 §8.2, §8.5, §8.6)."
        }
      />
      <div className="mb-4 inline-flex rounded-lg bg-slate-100 p-1 text-sm">
        <button className={`rounded-md px-3 py-1.5 ${tab === "list" ? "bg-white font-medium shadow-sm ring-1 ring-blue-200" : "text-slate-500"}`} onClick={() => setTab("list")}>
          {qms ? "Approved Providers List" : "Approved Suppliers List"}
        </button>
        <button className={`rounded-md px-3 py-1.5 ${tab === "perf" ? "bg-white font-medium shadow-sm" : "text-slate-500"}`} onClick={() => setTab("perf")}>
          {qms ? "Approved Provider Performance" : "Supplier Performance Summary"}
        </button>
      </div>
      <div className="mb-3 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">📄 DOCUMENT #: UC-DC-008</div>
      {tab === "list" ? (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            <input className={`${inputClass} max-w-xs`} placeholder={qms ? "Search providers..." : "Search suppliers..."} value={q} onChange={(e) => setQ(e.target.value)} />
            <GhostButton
              onClick={async () => {
                await api("/v1/suppliers", {
                  method: "POST",
                  body: JSON.stringify({
                    name: "Sample Logistics Ltd",
                    category: "logistics",
                    risk_level: "medium",
                    due_diligence_status: "complete",
                    commitment_status: "signed",
                  }),
                });
                reload();
              }}
            >
              {qms ? "📄 AI Import Provider List" : "📄 AI Import Supplier List"}
            </GhostButton>
            <PrimaryButton color="blue" onClick={() => setOpen(true)}>
              {qms ? "+ Add Provider" : "+ Add Supplier"}
            </PrimaryButton>
          </div>
          {rows.length === 0 ? (
            <EmptyState icon="🚚" label={qms ? "No external providers found." : "No suppliers found."} />
          ) : (
            <div className="overflow-hidden rounded-xl border bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-navy-800 text-white">
                  <tr>
                    {["Name", "Category", "Risk", "Due diligence", qms ? "System commitment" : "ABMS commitment"].map((h) => (
                      <th key={h} className="px-4 py-3">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => (
                    <tr key={s.id} className="border-t">
                      <td className="px-4 py-3 font-medium">{s.name}</td>
                      <td className="px-4 py-3">{s.category}</td>
                      <td className="px-4 py-3">{s.risk_level}</td>
                      <td className="px-4 py-3">{s.due_diligence_status}</td>
                      <td className="px-4 py-3">{s.commitment_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <EmptyState label="Performance scoring will roll up from audits and NCRs." />
      )}
      <Modal open={open} title={qms ? "Add External Provider" : "Add Supplier"} onClose={() => setOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            await api("/v1/suppliers", {
              method: "POST",
              body: JSON.stringify({
                name: fd.get("name"),
                category: fd.get("category"),
                risk_level: fd.get("risk"),
              }),
            });
            setOpen(false);
            reload();
          }}
        >
          <Field label="Name">
            <input name="name" required className={inputClass} />
          </Field>
          <Field label="Category">
            <input name="category" className={inputClass} placeholder={qms ? "service / material / outsourced process" : "agent / vendor / JV"} />
          </Field>
          <Field label={qms ? "Risk level" : "Bribery risk"}>
            <select name="risk" className={inputClass}>
              <option>low</option>
              <option>medium</option>
              <option>high</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2">
            <GhostButton onClick={() => setOpen(false)}>Cancel</GhostButton>
            <PrimaryButton type="submit" color="blue">
              Save
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
