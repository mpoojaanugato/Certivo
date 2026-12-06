"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, StatusBadge, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Ncr = {
  id: string;
  ncr_no: string;
  ncr_type: string;
  issued_to: string | null;
  date_issued: string | null;
  due_date: string | null;
  summary: string | null;
  status: string;
};

export default function NcrPage() {
  const { standard } = useStandard();
  const qms = standard.startsWith("ISO 9001");
  const { data, reload, error } = useList<Ncr>("/ncrs");
  const [open, setOpen] = useState(false);
  const openCount = data.filter((n) => n.status === "open").length;

  return (
    <div>
      <PageHeader
        title="NCR Management"
        subtitle={
          qms
            ? `Control of nonconforming outputs and corrective action (${standard} §8.7, §10.2).`
            : "Nonconformities, speak-up concerns, and corrective action (ISO 37001:2025 §10.2, §8.9, §8.10)."
        }
        actions={<PrimaryButton color="blue" onClick={() => setOpen(true)}>+ New NCR</PrimaryButton>}
      />
      <div className="mb-6 grid grid-cols-3 gap-3">
        <Stat label="Open" value={openCount} />
        <Stat label="Total" value={data.length} />
        <Stat label="Closed" value={data.filter((n) => n.status === "closed").length} />
      </div>
      {data.length === 0 ? (
        <EmptyState icon="⚠" label={qms ? "No nonconformities yet. Create one to start the improvement cycle." : "No NCRs yet. Create one to start the improvement cycle."} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-800 text-white">
              <tr>
                {["NCR #", "Type", "Issued To", "Due", "Summary", "Status"].map((h) => (
                  <th key={h} className="px-4 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((n) => (
                <tr key={n.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{n.ncr_no}</td>
                  <td className="px-4 py-3 capitalize">{n.ncr_type}</td>
                  <td className="px-4 py-3">{n.issued_to || "—"}</td>
                  <td className="px-4 py-3">{n.due_date || "—"}</td>
                  <td className="px-4 py-3">{n.summary || "—"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge value={n.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}

      <Modal open={open} title="Create New NCR" onClose={() => setOpen(false)}>
        <NcrForm
          qms={qms}
          onCancel={() => setOpen(false)}
          onSave={async (body) => {
            await api("/ncrs", { method: "POST", body: JSON.stringify(body) });
            setOpen(false);
            reload();
          }}
        />
      </Modal>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}

function NcrForm({ onSave, onCancel, qms }: { onSave: (b: object) => void; onCancel: () => void; qms: boolean }) {
  const [form, setForm] = useState({
    ncr_type: "internal",
    issued_to: "",
    date_issued: "2026-09-12",
    days_to_close: 14,
    due_date: "2026-09-26",
    raised_by: "",
    summary: "",
    description: "",
  });
  const set = (k: string, v: string | number) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(form);
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="NCR Type">
          <select className={inputClass} value={form.ncr_type} onChange={(e) => set("ncr_type", e.target.value)}>
            <option value="internal">{qms ? "Internal nonconformity" : "Internal"}</option>
            <option value="supplier">{qms ? "External provider" : "Supplier / business associate"}</option>
            <option value="investigation">{qms ? "Investigation / complaint" : "Bribery investigation"}</option>
          </select>
        </Field>
        <Field label="Issued To">
          <input className={inputClass} placeholder="Person or team" value={form.issued_to} onChange={(e) => set("issued_to", e.target.value)} />
        </Field>
        <Field label="Date Issued">
          <input type="date" className={inputClass} value={form.date_issued} onChange={(e) => set("date_issued", e.target.value)} />
        </Field>
        <Field label="Days to Close">
          <select className={inputClass} value={form.days_to_close} onChange={(e) => set("days_to_close", Number(e.target.value))}>
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
          </select>
        </Field>
        <Field label="Due Date (auto-calculated, editable)">
          <input type="date" className={inputClass} value={form.due_date} onChange={(e) => set("due_date", e.target.value)} />
        </Field>
        <Field label="Raised By">
          <input className={inputClass} value={form.raised_by} onChange={(e) => set("raised_by", e.target.value)} />
        </Field>
      </div>
      <Field label="Problem Summary">
        <input className={inputClass} value={form.summary} onChange={(e) => set("summary", e.target.value)} />
      </Field>
      <Field label="Detailed Description">
        <textarea className={inputClass} rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} />
      </Field>
      <Field label="Photos (up to 4)">
        <input type="file" multiple className="text-sm" />
      </Field>
      <Field label="Additional Annexures">
        <input type="file" multiple className="text-sm" />
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <GhostButton onClick={onCancel}>Cancel</GhostButton>
        <PrimaryButton type="submit" color="blue">
          Create NCR
        </PrimaryButton>
      </div>
    </form>
  );
}
