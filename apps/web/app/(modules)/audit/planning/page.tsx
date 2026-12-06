"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, Field, Modal, PageHeader, PrimaryButton, GhostButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";

const STATUS_OPTIONS = ["draft", "planned", "ready for audit", "in progress", "completed", "report draft", "report issued", "closed", "cancelled"];
const ASSESSMENT_OPTIONS = ["not assessed", "conforming", "nonconforming", "observation", "ofi", "n/a"];
const FINDING_OPTIONS = ["draft", "open", "submitted", "under review", "accepted", "corrective action required", "verified", "closed"];
const ACTION_OPTIONS = ["open", "in progress", "submitted", "under verification", "effective", "ineffective", "closed", "overdue"];

type AuditForm = {
  audit_number: string;
  organization: string;
  standard: string;
  audit_type: string;
  objective: string;
  criteria: string;
  start_date: string;
  end_date: string;
  opening_meeting: string;
  closing_meeting: string;
  report_due_date: string;
  scope: string;
  scope_statement: string;
  locations: string[];
  functions: string[];
  activities: string[];
  processes: string[];
  lead_auditor: string;
  auditors: string[];
  technical_experts: string[];
  observers: string[];
  status: string;
};

const defaultForm: AuditForm = {
  audit_number: "AUD-2026-001",
  organization: "ABC Manufacturing Pvt Ltd",
  standard: "ISO 37001:2025",
  audit_type: "Internal Audit",
  objective: "Evaluate conformity and effectiveness of the ABMS.",
  criteria: "ISO 37001:2025 + organization's ABMS documentation",
  start_date: "2026-09-15",
  end_date: "2026-09-17",
  opening_meeting: "2026-09-15T09:00",
  closing_meeting: "2026-09-17T16:00",
  report_due_date: "2026-09-20",
  scope: "Corporate Office, Manufacturing Plant",
  scope_statement: "Anti-bribery management activities associated with procurement, third-party management, sales and financial controls.",
  locations: ["Corporate Office", "Manufacturing Plant"],
  functions: ["Procurement", "Finance", "HR", "Sales", "Compliance"],
  activities: ["Third-party management", "Procurement", "Donations", "Gifts & hospitality"],
  processes: ["Leadership", "Compliance", "Procurement", "Finance", "HR", "Sales", "Third Party Management", "Internal Audit"],
  lead_auditor: "John Smith",
  auditors: ["John Smith"],
  technical_experts: [],
  observers: [],
  status: "in progress",
};

const QMS_DEFAULT_OVERRIDES: Partial<AuditForm> = {
  standard: "ISO 9001:2026",
  objective: "Evaluate conformity and effectiveness of the QMS.",
  criteria: "ISO 9001:2026 + organization's QMS documentation",
  scope_statement: "Quality management activities associated with customer requirements, design and development, production, delivery and after-sales service.",
  activities: ["Customer requirements", "Design & development", "Production & service provision", "Delivery", "After-sales service"],
  processes: ["Leadership", "Planning", "Operations", "Customer Requirements", "Design & Development", "Production", "Delivery", "Internal Audit"],
};

function defaultFormFor(standard: string): AuditForm {
  return standard.startsWith("ISO 9001") ? { ...defaultForm, ...QMS_DEFAULT_OVERRIDES } : { ...defaultForm };
}

type AuditPlan = {
  id: string;
  audit_number: string;
  objective?: string;
  criteria?: string;
  organization: string;
  standard: string;
  audit_type: string;
  start_date: string | null;
  end_date: string | null;
  opening_meeting?: string | null;
  closing_meeting?: string | null;
  report_due_date: string | null;
  lead_auditor: string;
  status: string;
  scope: string;
  scope_statement: string;
  locations: string[];
  functions: string[];
  activities: string[];
  processes: string[];
  auditors?: string[];
  technical_experts?: string[];
  observers?: string[];
};

export default function AuditPlanningPage() {
  const { standard: activeStandard } = useStandard();
  const [items, setItems] = useState<AuditPlan[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => ({ ...defaultFormFor(activeStandard), standard: activeStandard }));
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = async () => {
    const data = await api<AuditPlan[]>("/v1/audit-planning");
    setItems(data);
  };

  useEffect(() => {
    load().catch(() => setItems([]));
  }, []);

  const duration = useMemo(() => {
    if (!form.start_date || !form.end_date) return "—";
    const diff = new Date(form.end_date).getTime() - new Date(form.start_date).getTime();
    const days = Math.max(1, Math.round(diff / (1000 * 60 * 60 * 24)) + 1);
    return `${days} day${days === 1 ? "" : "s"}`;
  }, [form.start_date, form.end_date]);

  const onCreate = async () => {
    setLoading(true);
    try {
      await api(editingId ? `/v1/audit-planning/${editingId}` : "/v1/audit-planning", {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify({
          ...form,
          locations: form.locations,
          functions: form.functions,
          activities: form.activities,
          auditors: form.auditors,
          technical_experts: form.technical_experts,
          observers: form.observers,
          processes: form.processes,
        }),
      });
      setOpen(false);
      setEditingId(null);
      setForm({ ...defaultFormFor(activeStandard), standard: activeStandard });
      await load();
    } finally {
      setLoading(false);
    }
  };

  const onEdit = (item: AuditPlan) => {
    setEditingId(item.id);
    setForm({
      ...defaultForm,
      audit_number: item.audit_number || defaultForm.audit_number,
      organization: item.organization || "",
      standard: item.standard || activeStandard,
      audit_type: item.audit_type || defaultForm.audit_type,
      objective: item.objective || "",
      criteria: item.criteria || "",
      start_date: item.start_date || "",
      end_date: item.end_date || "",
      opening_meeting: item.opening_meeting ? item.opening_meeting.slice(0, 16) : "",
      closing_meeting: item.closing_meeting ? item.closing_meeting.slice(0, 16) : "",
      report_due_date: item.report_due_date || "",
      scope: item.scope || "",
      scope_statement: item.scope_statement || "",
      locations: item.locations || [],
      functions: item.functions || [],
      activities: item.activities || [],
      processes: item.processes || [],
      lead_auditor: item.lead_auditor === "Unassigned" ? "" : item.lead_auditor || "",
      auditors: item.auditors || [],
      technical_experts: item.technical_experts || [],
      observers: item.observers || [],
      status: item.status || defaultForm.status,
    });
    setOpen(true);
  };

  const onDuplicate = async (id: string) => {
    await api(`/v1/audit-planning/${id}/duplicate`, { method: "POST" });
    await load();
  };

  const onArchive = async (id: string) => {
    await api(`/v1/audit-planning/${id}/archive`, { method: "POST", body: JSON.stringify({ reason: "Archived from planning" }) });
    await load();
  };

  return (
    <div>
      <PageHeader
        title="Audit Planning"
        subtitle="Create and prepare audits before the fieldwork starts."
        actions={
          <PrimaryButton color="blue" onClick={() => { setEditingId(null); setForm({ ...defaultFormFor(activeStandard), standard: activeStandard }); setOpen(true); }}>
            + New Audit
          </PrimaryButton>
        }
      />

      {items.length === 0 ? (
        <EmptyState icon="🗓️" label="No audits planned yet. Create the first audit to begin." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">Audit ID</th>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Standard</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Lead Auditor</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-slate-200">
                  <td className="px-4 py-3 font-semibold text-slate-900">{item.audit_number}</td>
                  <td className="px-4 py-3">{item.organization}</td>
                  <td className="px-4 py-3">{item.standard}</td>
                  <td className="px-4 py-3">{item.audit_type}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {item.start_date && item.end_date ? `${item.start_date} to ${item.end_date}` : "—"}
                  </td>
                  <td className="px-4 py-3">{item.lead_auditor}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-700">
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Link href={`/audit/checklist/${item.id}`} className="rounded-xl border border-slate-200 bg-white/80 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">Checklist</Link>
                      <Link href={`/audit/evidence/${item.id}`} className="rounded-xl border border-slate-200 bg-white/80 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">Evidence</Link>
                      <Link href={`/audit/findings/${item.id}`} className="rounded-xl border border-slate-200 bg-white/80 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">Findings</Link>
                      <Link href={`/audit/report/${item.id}`} className="rounded-xl border border-slate-200 bg-white/80 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">Report</Link>
                      <GhostButton onClick={() => onEdit(item)}>Edit</GhostButton>
                      <GhostButton onClick={() => onDuplicate(item.id)}>Duplicate</GhostButton>
                      <GhostButton onClick={() => onArchive(item.id)}>Archive</GhostButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} title={editingId ? "Edit Audit" : "Create Audit"} onClose={() => { setOpen(false); setEditingId(null); }}>
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Audit Number"><input className={inputClass} value={form.audit_number} onChange={(e) => setForm({ ...form, audit_number: e.target.value })} /></Field>
          <Field label="Organization"><input className={inputClass} value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} /></Field>
          <Field label="Standard"><input className={inputClass} value={form.standard} onChange={(e) => setForm({ ...form, standard: e.target.value })} /></Field>
          <Field label="Audit Type"><select className={inputClass} value={form.audit_type} onChange={(e) => setForm({ ...form, audit_type: e.target.value })}>
            <option>Internal Audit</option>
            <option>Gap Assessment</option>
            <option>Certification Audit</option>
            <option>Follow-up Audit</option>
          </select></Field>
          <Field label="Audit Objective"><textarea className={`${inputClass} md:col-span-2`} rows={2} value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} /></Field>
          <Field label="Audit Criteria"><textarea className={`${inputClass} md:col-span-2`} rows={2} value={form.criteria} onChange={(e) => setForm({ ...form, criteria: e.target.value })} /></Field>

          <Field label="Audit Start Date"><input type="date" className={inputClass} value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></Field>
          <Field label="Audit End Date"><input type="date" className={inputClass} value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></Field>
          <Field label="Opening Meeting"><input type="datetime-local" className={inputClass} value={form.opening_meeting} onChange={(e) => setForm({ ...form, opening_meeting: e.target.value })} /></Field>
          <Field label="Closing Meeting"><input type="datetime-local" className={inputClass} value={form.closing_meeting} onChange={(e) => setForm({ ...form, closing_meeting: e.target.value })} /></Field>
          <Field label="Report Due Date"><input type="date" className={inputClass} value={form.report_due_date} onChange={(e) => setForm({ ...form, report_due_date: e.target.value })} /></Field>
          <Field label="Planning Status"><select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status}</option>)}
          </select></Field>

          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
            <div className="flex flex-wrap gap-3">
              <span><strong>Audit Duration:</strong> {duration}</span>
              <span><strong>Report Due:</strong> {form.report_due_date || "—"}</span>
            </div>
          </div>

          <Field label="Scope"><textarea className={`${inputClass} md:col-span-2`} rows={3} value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} /></Field>
          <Field label="Scope Statement"><textarea className={`${inputClass} md:col-span-2`} rows={3} value={form.scope_statement} onChange={(e) => setForm({ ...form, scope_statement: e.target.value })} /></Field>

          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 text-sm font-medium text-slate-700">Locations</div>
            <div className="flex flex-wrap gap-2">
              {[
                "Corporate Office",
                "Manufacturing Plant",
                "Warehouse",
              ].map((loc) => {
                const checked = form.locations.includes(loc);
                return (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setForm({
                      ...form,
                      locations: checked ? form.locations.filter((x) => x !== loc) : [...form.locations, loc],
                    })}
                    className={`rounded-full border px-2.5 py-1 text-xs ${checked ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600"}`}
                  >
                    {checked ? "☑" : "☐"} {loc}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 text-sm font-medium text-slate-700">Functions</div>
            <div className="flex flex-wrap gap-2">
              {["Procurement", "Finance", "HR", "Sales", "Compliance"].map((f) => {
                const checked = form.functions.includes(f);
                return <button key={f} type="button" onClick={() => setForm({ ...form, functions: checked ? form.functions.filter((x) => x !== f) : [...form.functions, f] })} className={`rounded-full border px-2.5 py-1 text-xs ${checked ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600"}`}>{checked ? "☑" : "☐"} {f}</button>;
              })}
            </div>
          </div>

          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 text-sm font-medium text-slate-700">Activities</div>
            <div className="flex flex-wrap gap-2">
              {[
                "Third-party management",
                "Procurement",
                "Donations",
                "Gifts & hospitality",
              ].map((a) => {
                const checked = form.activities.includes(a);
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setForm({
                      ...form,
                      activities: checked ? form.activities.filter((x) => x !== a) : [...form.activities, a],
                    })}
                    className={`rounded-full border px-2.5 py-1 text-xs ${checked ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600"}`}
                  >
                    {checked ? "☑" : "☐"} {a}
                  </button>
                );
              })}
            </div>
          </div>

          <Field label="Lead Auditor"><input className={inputClass} value={form.lead_auditor} onChange={(e) => setForm({ ...form, lead_auditor: e.target.value })} /></Field>
          <Field label="Auditors"><input className={inputClass} value={form.auditors.join(", ")} onChange={(e) => setForm({ ...form, auditors: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} /></Field>

          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 text-sm font-medium text-slate-700">Processes / activities</div>
            <div className="flex flex-wrap gap-2">
              {[
                "Leadership",
                "Compliance",
                "Procurement",
                "Finance",
                "HR",
                "Sales",
                "Third Party Management",
                "Internal Audit",
              ].map((proc) => {
                const checked = form.processes.includes(proc);
                return (
                  <button
                    key={proc}
                    type="button"
                    onClick={() => setForm({
                      ...form,
                      processes: checked ? form.processes.filter((x) => x !== proc) : [...form.processes, proc],
                    })}
                    className={`rounded-full border px-2.5 py-1 text-xs ${checked ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600"}`}
                  >
                    {checked ? "☑" : "☐"} {proc}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-2 mt-1 flex justify-end gap-3">
            <GhostButton onClick={() => { setOpen(false); setEditingId(null); }}>Cancel</GhostButton>
            <PrimaryButton color="blue" onClick={onCreate}>{loading ? "Saving..." : editingId ? "Save Changes" : "Save Audit"}</PrimaryButton>
          </div>
        </div>
      </Modal>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Standardized status model</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatusGroup title="Audit" values={STATUS_OPTIONS} />
          <StatusGroup title="Assessment" values={ASSESSMENT_OPTIONS} />
          <StatusGroup title="Finding" values={FINDING_OPTIONS} />
          <StatusGroup title="Corrective Action" values={ACTION_OPTIONS} />
        </div>
      </div>
    </div>
  );
}

function StatusGroup({ title, values }: { title: string; values: string[] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{title}</div>
      <div className="flex flex-wrap gap-2">
        {values.map((value) => (
          <span key={value} className="rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] uppercase tracking-[0.12em] text-slate-600">
            {value}
          </span>
        ))}
      </div>
    </div>
  );
}
