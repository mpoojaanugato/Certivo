"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Proc = {
  id: string;
  name: string;
  document_number: string | null;
  iso_clause: string | null;
  owner: string | null;
  status: string;
  description: string | null;
};

export default function ProcessPage() {
  const { standard } = useStandard();
  const qms = standard.startsWith("ISO 9001");
  const { data, reload } = useList<Proc>("/v1/processes");
  const [open, setOpen] = useState(false);

  return (
    <div>
      <PageHeader
        title={qms ? "Operational Planning" : "Process Control"}
        subtitle={
          qms
            ? `Plan and control operational processes (${standard} §4.4, §8.1).`
            : "Define ABMS operational processes and controls (ISO 37001 §4.4, §8.1)."
        }
        actions={<PrimaryButton color="blue" onClick={() => setOpen(true)}>+ New Process</PrimaryButton>}
      />
      {data.length === 0 ? (
        <EmptyState label="No processes defined yet." />
      ) : (
        <ul className="space-y-2">
          {data.map((p) => (
            <li key={p.id} className="rounded-xl border bg-white p-4">
              <div className="font-medium">{p.name}</div>
              <div className="text-sm text-slate-500">
                {p.document_number || "—"} · §{p.iso_clause || "8.1"} · {p.owner} · {p.status}
              </div>
              <p className="mt-1 text-sm text-slate-600">{p.description}</p>
            </li>
          ))}
        </ul>
      )}
      <Modal open={open} title="New Process" onClose={() => setOpen(false)}>
        <form
          className="grid grid-cols-2 gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            await api("/v1/processes", {
              method: "POST",
              body: JSON.stringify({
                name: fd.get("name"),
                document_number: fd.get("document_number"),
                iso_clause: fd.get("iso_clause"),
                owner: fd.get("owner"),
                prepared_by: fd.get("prepared_by"),
                core_team: fd.get("core_team"),
                customer: fd.get("customer"),
                revision: Number(fd.get("revision") || 0),
                effective_date: fd.get("effective_date") || null,
                revision_date: fd.get("revision_date") || null,
                customer_approval_date: fd.get("customer_approval_date") || null,
                status: fd.get("status"),
                description: fd.get("description"),
              }),
            });
            setOpen(false);
            reload();
          }}
        >
          <div className="col-span-2">
            <Field label="Process Name *">
              <input name="name" required className={inputClass} placeholder={qms ? "e.g. Order fulfilment" : "e.g. Due Diligence"} />
            </Field>
          </div>
          <Field label="Document Number">
            <input name="document_number" className={inputClass} placeholder="e.g. ABP-001" />
          </Field>
          <Field label={`${standard.split(":")[0]} Ref. Clause`}>
            <input name="iso_clause" className={inputClass} defaultValue={qms ? "8.1" : "8.2"} />
          </Field>
          <Field label="Process Owner">
            <input name="owner" className={inputClass} placeholder="Job title or name" />
          </Field>
          <Field label="Prepared By">
            <input name="prepared_by" className={inputClass} placeholder="Name & title" />
          </Field>
          <div className="col-span-2">
            <Field label="Core Team">
              <textarea name="core_team" className={inputClass} placeholder="List team members (one per line)" />
            </Field>
          </div>
          <Field label="Customer">
            <input name="customer" className={inputClass} placeholder="Customer name" />
          </Field>
          <Field label="Revision Number">
            <input name="revision" className={inputClass} defaultValue="0" />
          </Field>
          <Field label="Effective Date">
            <input name="effective_date" type="date" className={inputClass} />
          </Field>
          <Field label="Revision Date">
            <input name="revision_date" type="date" className={inputClass} />
          </Field>
          <Field label="Customer Approval Date">
            <input name="customer_approval_date" type="date" className={inputClass} />
          </Field>
          <Field label="Status">
            <select name="status" className={inputClass} defaultValue="draft">
              <option>draft</option>
              <option>active</option>
            </select>
          </Field>
          <div className="col-span-2">
            <Field label="Process Description">
              <textarea name="description" className={inputClass} placeholder="Brief description of this process..." />
            </Field>
          </div>
          <div className="col-span-2 flex justify-end gap-2">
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
