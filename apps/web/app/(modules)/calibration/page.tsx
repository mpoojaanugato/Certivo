"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Row = {
  id: string;
  instrument_id: string;
  description: string | null;
  serial_no: string | null;
  location: string | null;
  last_cal: string | null;
  interval_months: number | null;
  next_due: string | null;
  status: string;
  responsible: string | null;
};

export default function CalibrationPage() {
  const { standard } = useStandard();
  const qms = standard.startsWith("ISO 9001");
  const { data, reload } = useList<Row>("/v1/instruments");
  const [open, setOpen] = useState(false);
  const overdue = data.filter((d) => d.status === "overdue").length;
  return (
    <div>
      <PageHeader
        title="Calibration Control"
        subtitle={qms ? `Instrument register, calibration tracking and certificate management (${standard} §7.1.5)` : "Instrument register, calibration tracking and certificate management"}
        actions={<PrimaryButton color="blue" onClick={() => setOpen(true)}>+ Add Instrument</PrimaryButton>}
      />
      <div className="mb-5 grid grid-cols-4 gap-3">
        <Kpi icon="🔑" label="Total Instruments" value={data.length} />
        <Kpi icon="✓" label="In Tolerance" value={data.filter((d) => d.status === "in_tolerance").length} />
        <Kpi icon="⏱" label="Due Soon (≤30d)" value={0} />
        <Kpi icon="⚠" label="Overdue" value={overdue} />
      </div>
      <div className="mb-3 inline-flex rounded-lg bg-slate-100 p-1 text-sm">
        <span className="rounded-md bg-white px-3 py-1.5 font-medium shadow-sm">Instruments Register</span>
        <span className="px-3 py-1.5 text-slate-500">Calibration History</span>
        <span className="px-3 py-1.5 text-slate-500">Due This Month</span>
      </div>
      <div className="mb-3 flex gap-2">
        <input className={`${inputClass} flex-1`} placeholder="Search instrument..." />
        <select className={`${inputClass} w-40`}>
          <option>All Statuses</option>
        </select>
        <select className={`${inputClass} w-40`}>
          <option>All Locations</option>
        </select>
        <GhostButton>↓ Export CSV</GhostButton>
      </div>
      {data.length === 0 ? (
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-sm">
            <thead className="bg-navy-800 text-white">
              <tr>
                {["Instrument ID", "Description", "Serial No.", "Location", "Last Cal.", "Interval", "Next Due", "Days Until Due", "Status", "Responsible", "Action"].map(
                  (h) => (
                    <th key={h} className="px-3 py-3 text-left font-medium">
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
          </table>
          <EmptyState label="No instruments found." />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-800 text-white">
              <tr>
                {["Instrument ID", "Description", "Serial No.", "Location", "Status"].map((h) => (
                  <th key={h} className="px-3 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="px-3 py-3">{r.instrument_id}</td>
                  <td className="px-3 py-3">{r.description}</td>
                  <td className="px-3 py-3">{r.serial_no}</td>
                  <td className="px-3 py-3">{r.location}</td>
                  <td className="px-3 py-3">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={open} title="Add Instrument" onClose={() => setOpen(false)}>
        <InstForm
          onCancel={() => setOpen(false)}
          onSave={async (body) => {
            await api("/v1/instruments", { method: "POST", body: JSON.stringify(body) });
            setOpen(false);
            reload();
          }}
        />
      </Modal>
    </div>
  );
}

function Kpi({ icon, label, value }: { icon: string; label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <div className="text-2xl font-semibold">
        {icon} {value}
      </div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}

function InstForm({ onSave, onCancel }: { onSave: (b: object) => void; onCancel: () => void }) {
  const [instrument_id, setId] = useState("");
  const [description, setDesc] = useState("");
  const [location, setLoc] = useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ instrument_id, description, location, status: "in_tolerance" });
      }}
    >
      <Field label="Instrument ID">
        <input required className={inputClass} value={instrument_id} onChange={(e) => setId(e.target.value)} />
      </Field>
      <Field label="Description">
        <input className={inputClass} value={description} onChange={(e) => setDesc(e.target.value)} />
      </Field>
      <Field label="Location">
        <input className={inputClass} value={location} onChange={(e) => setLoc(e.target.value)} />
      </Field>
      <div className="flex justify-end gap-2">
        <GhostButton onClick={onCancel}>Cancel</GhostButton>
        <PrimaryButton type="submit" color="blue">
          Save
        </PrimaryButton>
      </div>
    </form>
  );
}
