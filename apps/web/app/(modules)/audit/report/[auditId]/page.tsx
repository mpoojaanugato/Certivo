"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Field, GhostButton, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { API_BASE, api, authHeaders } from "@/lib/api";

const sections = ["Executive Summary", "Audit Scope", "Audit Team", "Audit Methodology", "Audit Results", "Findings", "Evidence Summary", "Conclusion", "Appendix"];
type ReportData = { audit: { audit_number: string; organization: string; standard: string; start_date?: string; end_date?: string; scope: string; lead_auditor: string; processes: string[] }; readiness: Record<string, boolean>; stats: { total_requirements: number; assessed: number; conforming: number; nonconforming: number; observations: number; ofi: number; na: number; evidence: number; findings: number }; report?: { conclusion?: string; template?: string; included_sections?: string[] } | null };

const emptyReportData = (auditId: string): ReportData => ({
  audit: {
    audit_number: auditId,
    organization: "Audit workspace",
    standard: "ISO 37001:2025",
    scope: "No live audit record has been created yet.",
    lead_auditor: "Unassigned",
    processes: [],
  },
  readiness: {
    audit_information: false,
    scope: false,
    team: false,
    processes: false,
    checklist: false,
    evidence: false,
    findings: false,
  },
  stats: {
    total_requirements: 0,
    assessed: 0,
    conforming: 0,
    nonconforming: 0,
    observations: 0,
    ofi: 0,
    na: 0,
    evidence: 0,
    findings: 0,
  },
});

export default function AuditReportPage() {
  const params = useParams<{ auditId?: string }>();
  const auditId = params?.auditId || "AUD-2026-001";
  const [data, setData] = useState<ReportData | null>(null);
  const [template, setTemplate] = useState("ISO 37001 Internal Audit");
  const [included, setIncluded] = useState(sections);
  const [conclusion, setConclusion] = useState("The audit evaluated the organization's ABMS against the defined audit criteria. The final conclusion remains subject to auditor review and approval.");

  const load = async () => {
    try {
      const result = await api<ReportData>(`/v1/audit-report/${auditId}`);
      setData(result);
      const isQms = (result.audit.standard || "").startsWith("ISO 9001");
      const defaultConclusion = isQms
        ? "The audit evaluated the organization's QMS against the defined audit criteria. The final conclusion remains subject to auditor review and approval."
        : "The audit evaluated the organization's ABMS against the defined audit criteria. The final conclusion remains subject to auditor review and approval.";
      if (result.report?.template) setTemplate(result.report.template);
      if (result.report?.included_sections?.length) setIncluded(result.report.included_sections);
      setConclusion(result.report?.conclusion || defaultConclusion);
    } catch {
      setData(emptyReportData(auditId));
    }
  };
  useEffect(() => { load().catch(() => undefined); }, [auditId]);

  const ready = data ? Object.values(data.readiness).filter(Boolean).length : 0;
  const readinessItems = data ? [["Audit information", data.readiness.audit_information], ["Audit scope", data.readiness.scope], ["Audit team", data.readiness.team], ["Processes", data.readiness.processes], ["Checklist completed", data.readiness.checklist], ["Evidence available", data.readiness.evidence], ["Findings completed", data.readiness.findings]] : [];
  const completion = readinessItems.length ? Math.round((ready / readinessItems.length) * 100) : 0;

  const save = async () => {
    await api(`/v1/audit-report/${auditId}`, { method: "POST", body: JSON.stringify({ template, included_sections: included, conclusion }) });
    await load();
  };

  const generateDocx = async () => {
    if (!data) return;
    const reportData = data;
    await save();
    const response = await fetch(`${API_BASE}/v1/audit-report/${auditId}/docx`, { cache: "no-store", headers: await authHeaders() });
    if (!response.ok) throw new Error(await response.text() || "Unable to generate DOCX");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${reportData.audit.audit_number}-report.docx`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!data) return <div className="text-sm text-slate-500">Loading report readiness...</div>;

  const isQmsAudit = data.audit.standard.startsWith("ISO 9001");
  const stdShort = data.audit.standard.split(":")[0];
  const templateOptions = [
    `${stdShort} Internal Audit`,
    `${stdShort} Gap Assessment`,
    isQmsAudit ? `${stdShort} External Provider Audit` : `${stdShort} Supplier Audit`,
    "Custom Template",
  ];
  const selectOptions = templateOptions.includes(template) ? templateOptions : [template, ...templateOptions];

  return <div>
    <PageHeader title="Audit Report" subtitle={`${data.audit.organization} · ${data.audit.audit_number}`} actions={<div className="flex flex-wrap gap-2"><GhostButton onClick={() => window.print()}>Print / Save PDF</GhostButton><GhostButton onClick={generateDocx}>Generate DOCX</GhostButton><PrimaryButton color="blue" onClick={save}>Save Report</PrimaryButton></div>} />
    <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-3 flex items-center justify-between"><div><div className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Report Readiness</div><div className="mt-1 text-3xl font-bold text-slate-900">{completion}%</div></div><div className="text-right text-sm text-slate-500">{ready} of {readinessItems.length} checks passed</div></div><div className="mb-4 h-3 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-emerald-500" style={{ width: `${completion}%` }} /></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{readinessItems.map(([label, ok]) => <div key={String(label)} className={`rounded-xl px-3 py-2 text-sm ${ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{ok ? "✓" : "⚠"} {label}</div>)}</div></div>
    <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]"><aside className="space-y-5"><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><Field label="Report Template"><select className={inputClass} value={template} onChange={(e) => setTemplate(e.target.value)}>{selectOptions.map((option) => <option key={option}>{option}</option>)}</select></Field></div><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-3 font-semibold text-slate-900">Include</div><div className="space-y-2">{sections.map((section) => <label key={section} className="flex gap-2 text-sm text-slate-700"><input type="checkbox" checked={included.includes(section)} onChange={(e) => setIncluded(e.target.checked ? [...included, section] : included.filter((item) => item !== section))} />{section}</label>)}</div></div></aside><main className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"><div className="border-b-2 border-slate-900 pb-6 text-center"><div className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500">Audit Report</div><h1 className="mt-3 text-3xl font-bold text-slate-900">{data.audit.organization}</h1><div className="mt-2 text-lg text-slate-600">{data.audit.standard}</div><div className="mt-4 text-sm text-slate-600">Audit No: {data.audit.audit_number} · {data.audit.start_date || "—"} to {data.audit.end_date || "—"}</div><div className="text-sm text-slate-600">Lead Auditor: {data.audit.lead_auditor}</div></div><section className="mt-8"><h2 className="text-lg font-bold text-slate-900">1. Audit Information</h2><p className="mt-2 text-sm leading-6 text-slate-600">This {template.toLowerCase()} assessed the {isQmsAudit ? "quality" : "anti-bribery"} management system against the defined audit criteria.</p></section><section className="mt-6"><h2 className="text-lg font-bold text-slate-900">2. Scope</h2><p className="mt-2 text-sm leading-6 text-slate-600">{data.audit.scope || "Scope has not been provided."}</p><p className="mt-2 text-sm text-slate-600">Processes: {data.audit.processes.join(", ") || "—"}</p></section><section className="mt-6"><h2 className="text-lg font-bold text-slate-900">3. Audit Results</h2><div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">{[["Assessed", data.stats.assessed], ["Conforming", data.stats.conforming], ["Nonconforming", data.stats.nonconforming], ["Observations", data.stats.observations], ["OFI", data.stats.ofi], ["N/A", data.stats.na]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-slate-50 p-3"><div className="text-xl font-bold text-slate-900">{value}</div><div className="text-xs text-slate-500">{label}</div></div>)}</div></section><section className="mt-6"><h2 className="text-lg font-bold text-slate-900">4. Conclusion</h2><Field label="Auditor-controlled conclusion"><textarea className={`${inputClass} mt-2`} rows={6} value={conclusion} onChange={(e) => setConclusion(e.target.value)} /></Field><div className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">The system draft is editable. Approve the conclusion only after reviewing the complete evidence and finalized findings.</div></section></main></div>
  </div>;
}
