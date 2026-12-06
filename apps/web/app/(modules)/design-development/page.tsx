"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Row = {
  id: string;
  title: string;
  product_service: string | null;
  lead: string | null;
  status: string | null;
  stage: string | null;
  created_at: string | null;
};

const STATUSES = ["planning", "in_progress", "verification", "validation", "completed", "change"];

export default function DesignDevelopmentPage() {
  const { standard } = useStandard();
  const { data, reload } = useList<Row>(`/v1/design-projects?standard=${encodeURIComponent(standard)}`);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rows = data.filter(
    (r) =>
      r.title.toLowerCase().includes(q.toLowerCase()) ||
      (r.product_service || "").toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div>
      <PageHeader
        title="Design & Development"
        subtitle={`Plan, design, develop and control design & development activities (${standard} §8.3).`}
        actions={
          <PrimaryButton color="blue" onClick={() => setOpen(true)}>
            + New Project
          </PrimaryButton>
        }
      />
      <div className="mb-3">
        <input className={`${inputClass} max-w-xs`} placeholder="Search projects..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {rows.length === 0 ? (
        <EmptyState icon="🧩" label="No design & development projects yet." />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-800 text-white">
              <tr>
                {["Title", "Product / Service", "Lead", "Status", "Created"].map((h) => (
                  <th key={h} className="px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{r.title}</td>
                  <td className="px-4 py-3">{r.product_service}</td>
                  <td className="px-4 py-3">{r.lead}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium">{r.status}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{r.created_at?.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={open} title="New Design Project" onClose={() => setOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            await api("/v1/design-projects", {
              method: "POST",
              body: JSON.stringify({
                title: fd.get("title"),
                product_service: fd.get("product_service") || null,
                lead: fd.get("lead") || null,
                stage: fd.get("stage") || null,
                status: fd.get("status"),
                description: fd.get("description") || null,
                clause_code: fd.get("clause") || null,
                standard_code: standard,
              }),
            });
            setOpen(false);
            reload();
          }}
        >
          <Field label="Title">
            <input name="title" required className={inputClass} placeholder="e.g. Pump enclosure redesign" />
          </Field>
          <Field label="Product / service">
            <input name="product_service" className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Lead">
              <input name="lead" className={inputClass} placeholder="Name / role" />
            </Field>
            <Field label="Stage">
              <input name="stage" className={inputClass} placeholder="inputs | controls | verification" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Status">
              <select name="status" className={inputClass} defaultValue="planning">
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s.replace("_", " ")}</option>
                ))}
              </select>
            </Field>
            <Field label="Clause">
              <input name="clause" className={inputClass} placeholder="8.3.4" />
            </Field>
          </div>
          <Field label="Description">
            <textarea name="description" className={inputClass} rows={3} />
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
