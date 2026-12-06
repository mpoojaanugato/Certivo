"use client";

import { useMemo, useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { useStandard } from "@/lib/standard";

const defaultChannels = [
  { id: "1", name: "Anti-bribery induction", audience: "All employees", channel: "In-person briefing", owner: "HR" },
  { id: "2", name: "Supplier code of conduct", audience: "Business associates", channel: "Email + portal", owner: "Procurement" },
  { id: "3", name: "Ethics hotline notice", audience: "All stakeholders", channel: "Website / posters", owner: "Legal & Compliance" },
  { id: "4", name: "Management briefing pack", audience: "Leadership", channel: "Monthly review", owner: "ABMS Lead" },
];

const QMS_DEFAULT_CHANNELS = [
  { id: "1", name: "Quality awareness induction", audience: "All employees", channel: "In-person briefing", owner: "HR" },
  { id: "2", name: "Supplier quality requirements", audience: "External providers", channel: "Email + portal", owner: "Procurement" },
  { id: "3", name: "Customer feedback channel", audience: "All customers", channel: "Website / surveys", owner: "Quality" },
  { id: "4", name: "Management review briefing", audience: "Leadership", channel: "Monthly review", owner: "QMS Lead" },
];

export default function CommunicationPage() {
  const { standard } = useStandard();
  const qms = standard.startsWith("ISO 9001");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(qms ? QMS_DEFAULT_CHANNELS : defaultChannels);
  const [form, setForm] = useState({ name: "", audience: "", channel: "", owner: "" });

  const total = useMemo(() => items.length, [items]);

  const handleSave = () => {
    if (!form.name.trim()) return;
    setItems((current) => [
      { id: String(Date.now()), name: form.name, audience: form.audience || "All staff", channel: form.channel || "Internal comms", owner: form.owner || "Owner" },
      ...current,
    ]);
    setForm({ name: "", audience: "", channel: "", owner: "" });
    setOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Communication & Awareness"
        subtitle={
          qms
            ? `Internal and external communication of the quality management system (${standard} §7.4).`
            : "Drive anti-bribery awareness, stakeholder messaging, and policy communication across the organization (ISO 37001:2025 §7.3, §7.4)."
        }
        actions={
          <PrimaryButton color="blue" onClick={() => setOpen(true)}>
            + New Communication
          </PrimaryButton>
        }
      />

      <div className="mb-4 grid gap-4 md:grid-cols-3">
        <StatCard label="Active channels" value={String(total)} tone="blue" />
        <StatCard label="Audience groups" value="12" tone="navy" />
        <StatCard label="Awareness coverage" value="96%" tone="green" />
      </div>

      {items.length === 0 ? (
        <EmptyState icon="✉" label="No communication activities recorded yet." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-900 text-white">
              <tr>
                {"Activity, Audience, Channel, Owner".split(", ").map((header) => (
                  <th key={header} className="px-4 py-3 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{item.name}</td>
                  <td className="px-4 py-3 text-slate-600">{item.audience}</td>
                  <td className="px-4 py-3 text-slate-600">{item.channel}</td>
                  <td className="px-4 py-3 text-slate-600">{item.owner}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} title="New Communication Activity" onClose={() => setOpen(false)}>
        <div className="space-y-4">
          <Field label="Activity name">
            <input
              className={inputClass}
              value={form.name}
              onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))}
              placeholder={qms ? "Quality onboarding briefing" : "Anti-bribery onboarding briefing"}
            />
          </Field>
          <Field label="Audience">
            <input
              className={inputClass}
              value={form.audience}
              onChange={(e) => setForm((current) => ({ ...current, audience: e.target.value }))}
              placeholder="All employees / suppliers / leadership"
            />
          </Field>
          <Field label="Channel">
            <input
              className={inputClass}
              value={form.channel}
              onChange={(e) => setForm((current) => ({ ...current, channel: e.target.value }))}
              placeholder="Email, training, poster, webinar"
            />
          </Field>
          <Field label="Owner">
            <input
              className={inputClass}
              value={form.owner}
              onChange={(e) => setForm((current) => ({ ...current, owner: e.target.value }))}
              placeholder="HR / Compliance / Procurement"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <GhostButton onClick={() => setOpen(false)}>Cancel</GhostButton>
            <PrimaryButton color="blue" onClick={handleSave}>Save</PrimaryButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: string; tone: "blue" | "navy" | "green" }) {
  const tones = {
    blue: "border-blue-200 bg-blue-50 text-blue-700",
    navy: "border-slate-200 bg-slate-100 text-slate-700",
    green: "border-emerald-200 bg-emerald-50 text-emerald-700",
  };

  return (
    <div className={`rounded-2xl border p-4 ${tones[tone]}`}>
      <div className="text-xs font-semibold uppercase tracking-[0.2em] opacity-70">{label}</div>
      <div className="mt-3 text-2xl font-bold">{value}</div>
    </div>
  );
}
