"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Field, GhostButton, PageHeader, PrimaryButton, StatusBadge, inputClass } from "@/components/ui";
import { api } from "@/lib/api";

const EVIDENCE_TYPES = ["Document", "Record", "Interview", "Observation", "Sample", "Photograph", "System Record", "Other"];

type Evidence = {
  id: string;
  title: string;
  evidence_type?: string | null;
  description?: string | null;
  evidence_date?: string | null;
  source?: string | null;
  process?: string | null;
  clause_code?: string | null;
  collected_by?: string | null;
  attachment?: string | null;
  linked_requirement_ids: string[];
  linked_finding_ids: string[];
  interview_data: Record<string, string>;
  sample_data: Record<string, string>;
};

type Audit = { audit_number: string; organization: string; processes: string[] };

const blankForm = {
  title: "",
  evidence_type: "Document",
  description: "",
  evidence_date: "2026-09-17",
  source: "",
  process: "",
  clause_code: "",
  collected_by: "",
  attachment: "",
  requirement_id: "",
};

export default function AuditEvidencePage() {
  const params = useParams<{ auditId?: string }>();
  const auditId = params?.auditId || "AUD-2026-001";
  const [audit, setAudit] = useState<Audit>({ audit_number: auditId, organization: "Audit", processes: [] });
  const [items, setItems] = useState<Evidence[]>([]);
  const [form, setForm] = useState(blankForm);
  const [showForm, setShowForm] = useState(false);
  const [mode, setMode] = useState<"standard" | "interview" | "sample">("standard");
  const [interview, setInterview] = useState({ interviewee: "", position: "", department: "", date: "2026-09-17", auditor: "", q1: "", r1: "", q2: "", r2: "" });
  const [sample, setSample] = useState({ population: "", sampleSize: "", method: "Risk Based", records: "" });
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const load = async () => {
    const [audits, evidence] = await Promise.all([
      api<Audit[]>("/v1/audit-planning"),
      api<Evidence[]>(`/v1/audit-evidence/${auditId}`),
    ]);
    const match = audits.find((row) => row.audit_number === auditId || row.audit_number === auditId);
    if (match) setAudit(match);
    setItems(evidence);
  };

  useEffect(() => {
    load().catch(() => undefined);
  }, [auditId]);

  const filtered = useMemo(() => items.filter((item) => {
    const text = `${item.title} ${item.description || ""} ${item.source || ""} ${item.process || ""}`.toLowerCase();
    return (!query || text.includes(query.toLowerCase())) && (typeFilter === "all" || item.evidence_type === typeFilter);
  }), [items, query, typeFilter]);

  const counts = useMemo(() => EVIDENCE_TYPES.reduce<Record<string, number>>((acc, type) => {
    acc[type] = items.filter((item) => item.evidence_type === type).length;
    return acc;
  }, {}), [items]);

  const addEvidence = async () => {
    const isInterview = mode === "interview";
    const isSample = mode === "sample";
    const title = isInterview ? `Interview with ${interview.interviewee || "Unnamed interviewee"}` : isSample ? `${sample.sampleSize || "Sample"} records sampled` : form.title;
    if (!title.trim()) return;
    await api(`/v1/audit-evidence/${auditId}`, {
      method: "POST",
      body: JSON.stringify({
        ...form,
        title,
        evidence_type: isInterview ? "Interview" : isSample ? "Sample" : form.evidence_type,
        interview_data: isInterview ? interview : {},
        sample_data: isSample ? sample : {},
        linked_requirement_ids: form.requirement_id ? [form.requirement_id] : [],
      }),
    });
    setShowForm(false);
    setForm(blankForm);
    await load();
  };

  return (
    <div>
      <PageHeader title="Evidence" subtitle={`${audit.organization} · ${audit.audit_number}`} actions={<PrimaryButton color="blue" onClick={() => { setMode("standard"); setShowForm(true); }}>+ Add Evidence</PrimaryButton>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        {[{ label: "Total", value: items.length }, ...EVIDENCE_TYPES.slice(0, 3).map((type) => ({ label: type + "s", value: counts[type] || 0 }))].map((stat) => <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-2xl font-bold text-slate-900">{stat.value}</div><div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{stat.label}</div></div>)}
      </div>
      <div className="mb-5 flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <input className={`${inputClass} min-w-64 flex-1`} placeholder="Search evidence..." value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className={`${inputClass} w-44`} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}><option value="all">All types</option>{EVIDENCE_TYPES.map((type) => <option key={type}>{type}</option>)}</select>
        <select className={`${inputClass} w-44`}><option>All clauses</option><option>8.2</option><option>8.3</option><option>9.2</option></select>
        <select className={`${inputClass} w-44`}><option>All processes</option>{audit.processes.map((process) => <option key={process}>{process}</option>)}</select>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          {filtered.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No evidence matches this audit and filter.</div> : filtered.map((item) => <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700">{item.id.slice(0, 8)}</div><div className="text-lg font-semibold text-slate-900">{item.title}</div><div className="mt-1 text-sm text-slate-600">{item.description || "No description"}</div></div><StatusBadge value={item.evidence_type || "Other"} /></div><div className="mt-4 grid gap-2 text-xs text-slate-500 sm:grid-cols-4"><span>Clause: <b className="text-slate-800">{item.clause_code || "—"}</b></span><span>Process: <b className="text-slate-800">{item.process || "—"}</b></span><span>Collected by: <b className="text-slate-800">{item.collected_by || "—"}</b></span><span>Date: <b className="text-slate-800">{item.evidence_date || "—"}</b></span></div><div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600"><b>Traceability</b><div className="mt-1 flex flex-wrap gap-3"><span>Requirements → {item.linked_requirement_ids.length ? item.linked_requirement_ids.join(", ") : "—"}</span><span>Findings → {item.linked_finding_ids.length ? item.linked_finding_ids.join(", ") : "—"}</span></div></div></div>)}
        </div>
        {showForm && <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center justify-between"><h2 className="font-semibold text-slate-900">Add Evidence</h2><GhostButton onClick={() => setShowForm(false)}>Close</GhostButton></div><div className="mb-4 flex gap-2"><GhostButton onClick={() => setMode("standard")}>Evidence</GhostButton><GhostButton onClick={() => setMode("interview")}>+ Interview</GhostButton><GhostButton onClick={() => setMode("sample")}>+ Sample</GhostButton></div>{mode === "standard" && <div className="space-y-3"><Field label="Evidence Title"><input className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field><Field label="Evidence Type"><select className={inputClass} value={form.evidence_type} onChange={(e) => setForm({ ...form, evidence_type: e.target.value })}>{EVIDENCE_TYPES.map((type) => <option key={type}>{type}</option>)}</select></Field><Field label="Description"><textarea className={inputClass} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field><Field label="Date"><input type="date" className={inputClass} value={form.evidence_date} onChange={(e) => setForm({ ...form, evidence_date: e.target.value })} /></Field><Field label="Source"><input className={inputClass} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} /></Field><Field label="Process"><select className={inputClass} value={form.process} onChange={(e) => setForm({ ...form, process: e.target.value })}><option value="">Select process</option>{audit.processes.map((process) => <option key={process}>{process}</option>)}</select></Field><Field label="Clause"><input className={inputClass} placeholder="8.2" value={form.clause_code} onChange={(e) => setForm({ ...form, clause_code: e.target.value })} /></Field><Field label="Collected By"><input className={inputClass} value={form.collected_by} onChange={(e) => setForm({ ...form, collected_by: e.target.value })} /></Field><Field label="Attachment"><input className={inputClass} placeholder="File name or reference" value={form.attachment} onChange={(e) => setForm({ ...form, attachment: e.target.value })} /></Field></div>}{mode === "interview" && <div className="space-y-3"><Field label="Interviewee"><input className={inputClass} value={interview.interviewee} onChange={(e) => setInterview({ ...interview, interviewee: e.target.value })} /></Field><Field label="Position"><input className={inputClass} value={interview.position} onChange={(e) => setInterview({ ...interview, position: e.target.value })} /></Field><Field label="Department"><input className={inputClass} value={interview.department} onChange={(e) => setInterview({ ...interview, department: e.target.value })} /></Field><Field label="Auditor"><input className={inputClass} value={interview.auditor} onChange={(e) => setInterview({ ...interview, auditor: e.target.value })} /></Field><Field label="Q1"><input className={inputClass} value={interview.q1} onChange={(e) => setInterview({ ...interview, q1: e.target.value })} /></Field><Field label="Response"><textarea className={inputClass} rows={3} value={interview.r1} onChange={(e) => setInterview({ ...interview, r1: e.target.value })} /></Field><Field label="Q2"><input className={inputClass} value={interview.q2} onChange={(e) => setInterview({ ...interview, q2: e.target.value })} /></Field><Field label="Response"><textarea className={inputClass} rows={3} value={interview.r2} onChange={(e) => setInterview({ ...interview, r2: e.target.value })} /></Field></div>}{mode === "sample" && <div className="space-y-3"><Field label="Population"><input className={inputClass} placeholder="250 suppliers" value={sample.population} onChange={(e) => setSample({ ...sample, population: e.target.value })} /></Field><Field label="Sample Size"><input className={inputClass} value={sample.sampleSize} onChange={(e) => setSample({ ...sample, sampleSize: e.target.value })} /></Field><Field label="Sampling Method"><select className={inputClass} value={sample.method} onChange={(e) => setSample({ ...sample, method: e.target.value })}><option>Risk Based</option><option>Random</option><option>Systematic</option><option>Judgemental</option></select></Field><Field label="Sampled Records"><textarea className={inputClass} rows={5} placeholder="ABC\nXYZ\nDEF" value={sample.records} onChange={(e) => setSample({ ...sample, records: e.target.value })} /></Field></div>}<div className="mt-5 flex justify-end"><PrimaryButton color="blue" onClick={addEvidence}>Save as Evidence</PrimaryButton></div></div>}
      </div>
    </div>
  );
}
