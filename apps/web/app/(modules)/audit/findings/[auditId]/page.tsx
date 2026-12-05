"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Field, GhostButton, PageHeader, PrimaryButton, StatusBadge, inputClass } from "@/components/ui";
import { api } from "@/lib/api";

const TYPES = ["Major NC", "Minor NC", "Observation", "OFI"];
const statuses = ["Draft", "Final"];

type Evidence = { id: string; title: string; evidence_type?: string | null };
type Finding = { id: string; title: string; finding_type: string; status: string; clause_code?: string | null; process?: string | null; objective_evidence?: string | null; linked_evidence_ids: string[] };

const blank = { finding_type: "Minor NC", clause_code: "", process: "", title: "", criterion: "", objective_evidence: "", statement_of_nonconformity: "", auditor: "", status: "Draft" };

export default function AuditFindingsPage() {
  const params = useParams<{ auditId?: string }>();
  const auditId = params?.auditId || "AUD-2026-001";
  const [findings, setFindings] = useState<Finding[]>([]);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [form, setForm] = useState(blank);
  const [linkedEvidence, setLinkedEvidence] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  const load = async () => {
    const [findingRows, evidenceRows] = await Promise.all([api<Finding[]>(`/v1/audit-findings/${auditId}`), api<Evidence[]>(`/v1/audit-evidence/${auditId}`)]);
    setFindings(findingRows);
    setEvidence(evidenceRows);
  };
  useEffect(() => { load().catch(() => undefined); }, [auditId]);

  const stats = useMemo(() => ({
    total: findings.length,
    major: findings.filter((row) => row.finding_type === "Major NC").length,
    minor: findings.filter((row) => row.finding_type === "Minor NC").length,
    observation: findings.filter((row) => row.finding_type === "Observation").length,
    ofi: findings.filter((row) => row.finding_type === "OFI").length,
  }), [findings]);

  const quality = [
    ["Clause identified", Boolean(form.clause_code)],
    ["Requirement identified", Boolean(form.criterion)],
    ["Objective evidence provided", Boolean(form.objective_evidence)],
    ["Evidence linked", linkedEvidence.length > 0],
    ["Process identified", Boolean(form.process)],
    ["Finding classification selected", Boolean(form.finding_type)],
  ];
  const ready = quality.every(([, ok]) => ok);

  const create = async () => {
    if (!ready || !form.title.trim()) return;
    await api(`/v1/audit-findings/${auditId}`, { method: "POST", body: JSON.stringify({ ...form, linked_evidence_ids: linkedEvidence, severity: form.finding_type === "Major NC" ? "major" : "medium" }) });
    setOpen(false);
    setForm(blank);
    setLinkedEvidence([]);
    await load();
  };

  return <div>
    <PageHeader title="Findings" subtitle={`Professional finding records for ${auditId}`} actions={<PrimaryButton color="blue" onClick={() => setOpen(true)}>+ Create Finding</PrimaryButton>} />
    <div className="mb-5 grid gap-3 sm:grid-cols-5">{[["Total Findings", stats.total], ["Major NC", stats.major], ["Minor NC", stats.minor], ["Observation", stats.observation], ["OFI", stats.ofi]].map(([label, value]) => <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-2xl font-bold text-slate-900">{value}</div><div className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</div></div>)}</div>
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500"><tr><th className="px-4 py-3">ID</th><th className="px-4 py-3">Clause</th><th className="px-4 py-3">Process</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Evidence</th></tr></thead><tbody>{findings.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-500">No findings captured for this audit.</td></tr> : findings.map((row) => <tr key={row.id} className="border-t border-slate-100"><td className="px-4 py-3 font-semibold text-blue-700">{row.id.slice(0, 8)}</td><td className="px-4 py-3">{row.clause_code || "—"}</td><td className="px-4 py-3">{row.process || "—"}</td><td className="px-4 py-3"><StatusBadge value={row.finding_type} /></td><td className="px-4 py-3"><StatusBadge value={row.status} /></td><td className="px-4 py-3">{row.linked_evidence_ids.length}</td></tr>)}</tbody></table></div>
    {open && <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]"><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold text-slate-900">Create Finding</h2><GhostButton onClick={() => setOpen(false)}>Close</GhostButton></div><div className="mb-5 grid gap-2 sm:grid-cols-4">{TYPES.map((type) => <button key={type} type="button" onClick={() => setForm({ ...form, finding_type: type })} className={`rounded-xl border px-3 py-3 text-sm text-left ${form.finding_type === type ? "border-blue-300 bg-blue-50 text-blue-800" : "border-slate-200 text-slate-600"}`}>○ {type}</button>)}</div><div className="grid gap-4 md:grid-cols-2"><Field label="Audit"><input className={inputClass} value={auditId} readOnly /></Field><Field label="Clause"><input className={inputClass} placeholder="8.2" value={form.clause_code} onChange={(e) => setForm({ ...form, clause_code: e.target.value })} /></Field><Field label="Process"><input className={inputClass} placeholder="Third Party Management" value={form.process} onChange={(e) => setForm({ ...form, process: e.target.value })} /></Field><Field label="Auditor"><input className={inputClass} value={form.auditor} onChange={(e) => setForm({ ...form, auditor: e.target.value })} /></Field><Field label="Finding Title"><input className={`${inputClass} md:col-span-2`} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field><Field label="Requirement / Criterion"><textarea className={`${inputClass} md:col-span-2`} rows={3} placeholder="What requirement was expected?" value={form.criterion} onChange={(e) => setForm({ ...form, criterion: e.target.value })} /></Field><Field label="Objective Evidence"><textarea className={`${inputClass} md:col-span-2`} rows={4} placeholder="What did the auditor actually see?" value={form.objective_evidence} onChange={(e) => setForm({ ...form, objective_evidence: e.target.value })} /></Field><Field label="Statement of Nonconformity"><textarea className={`${inputClass} md:col-span-2`} rows={4} placeholder="What is the problem?" value={form.statement_of_nonconformity} onChange={(e) => setForm({ ...form, statement_of_nonconformity: e.target.value })} /></Field><Field label="Status"><select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></Field></div></div><aside className="space-y-5"><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-3 font-semibold text-slate-900">Evidence supporting finding</h2>{evidence.length === 0 ? <p className="text-sm text-slate-500">Add evidence first.</p> : <div className="space-y-2">{evidence.map((item) => <label key={item.id} className="flex gap-2 text-sm text-slate-700"><input type="checkbox" checked={linkedEvidence.includes(item.id)} onChange={(e) => setLinkedEvidence(e.target.checked ? [...linkedEvidence, item.id] : linkedEvidence.filter((id) => id !== item.id))} />{item.title}</label>)}</div>}</div><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-3 font-semibold text-slate-900">Finding Quality Check</h2><div className="space-y-2 text-sm">{quality.map(([label, ok]) => <div key={String(label)} className={ok ? "text-emerald-700" : "text-amber-700"}>{ok ? "✓" : "⚠"} {label}</div>)}</div><div className={`mt-4 rounded-xl px-3 py-2 text-sm font-semibold ${ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{ready ? "READY" : "Complete the required fields"}</div><div className="mt-4 flex justify-end"><PrimaryButton color="blue" onClick={create}>Save Finding</PrimaryButton></div></div></aside></div>}
  </div>;
}
