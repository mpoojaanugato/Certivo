"use client";

import { Fragment, useEffect, useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, StatusBadge, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useSystemTerms } from "@/lib/standard";
import { useList } from "@/lib/useList";

const TABS = [
  ["policies", "Policies"],
  ["objectives", "Objectives & Targets"],
  ["parties", "Interested Parties & Issues"],
  ["risks", "Risk Management"],
  ["opportunities", "Opportunity Management"],
] as const;

type Tab = (typeof TABS)[number][0];

type Policy = {
  id: string;
  title: string;
  policy_number: string | null;
  version: string | null;
  effective_date: string | null;
  review_date: string | null;
  owner: string | null;
  approver: string | null;
  approval_date: string | null;
  body: string | null;
  attached_document: string | null;
  related_objectives: string[];
  related_risks: string[];
  related_controls: string[];
  communicated_to: string[];
  communication_methods: string[];
  communicated_date: string | null;
  clause_code: string | null;
  status: string;
  audit_requirement_ids: string[];
  evidence_ids: string[];
  finding_ids: string[];
  document_ids: string[];
};
type PolicyRevision = { id: string; version: string | null; changed_by: string | null; snapshot: { title?: string; status?: string; approval_date?: string | null }; created_at: string | null };
type Objective = {
  id: string; objective_code: string | null; title: string; metric: string | null; target: string | null; baseline: number | null; target_value: number | null; unit: string | null; measurement_method: string | null;
  owner: string | null; start_date: string | null; due_date: string | null; review_frequency: string | null; current_value: number | null; comments: string | null; evidence: string | null;
  related_risks: string[]; related_opportunities: string[]; related_controls: string[]; audit_requirement_ids: string[]; evidence_ids: string[]; finding_ids: string[]; document_ids: string[]; status: string;
};
type ObjectiveResult = { id: string; period: string; actual_value: number; status: string; comments: string | null; evidence: string | null; created_at: string | null };
type Party = { id: string; name: string; category: string | null; party_type: string | null; internal_external: string | null; needs: string | null; expectations: string | null; applicable_requirements: string | null; abms_relevance: string | null; influence: string | null; risk_relevance: string | null; monitoring_method: string | null; review_frequency: string | null; owner: string | null; evidence: string | null; last_review: string | null; next_review: string | null; related_issue_ids: string[]; audit_requirement_ids: string[]; evidence_ids: string[]; finding_ids: string[]; document_ids: string[] };
type Issue = { id: string; issue_code: string | null; issue_type: string; title: string; description: string | null; relevant_function: string | null; impact: string | null; abms_relevance: string | null; source: string | null; review_date: string | null; owner: string | null; related_party_ids: string[]; related_risk_ids: string[]; related_opportunity_ids: string[]; related_control_ids: string[]; related_objective_ids: string[]; evidence: string | null; audit_requirement_ids: string[]; evidence_ids: string[]; finding_ids: string[]; document_ids: string[] };
type Risk = { id: string; risk_code: string | null; title: string; process: string | null; activity: string | null; location: string | null; business_associate: string | null; transaction_type: string | null; scenario: string | null; involved_parties: string | null; bribery_location: string | null; bribery_form: string | null; risk_factors: string[]; inherent_likelihood: number | null; inherent_impact: number | null; inherent_score: number | null; existing_controls: string[]; residual_likelihood: number | null; residual_impact: number | null; residual_score: number | null; treatment: string | null; treatment_plan: string | null; owner: string | null; review_date: string | null; related_party_ids: string[]; related_issue_ids: string[]; related_control_ids: string[]; related_objective_ids: string[]; evidence: string | null; audit_requirement_ids: string[]; evidence_ids: string[]; finding_ids: string[]; document_ids: string[]; status: string };
type Opportunity = { id: string; opportunity_code: string | null; title: string; source: string | null; description: string | null; expected_benefit: string | null; action: string | null; owner: string | null; priority: string; target_date: string | null; status: string; evidence: string | null; audit_requirement_ids: string[]; evidence_ids: string[]; finding_ids: string[]; document_ids: string[] };
type OpportunityAction = { id: string; action: string; responsible_person: string | null; due_date: string | null; evidence: string | null; completion: number; status: string };
type Traceability = { audit_requirement_ids: string[]; evidence_ids: string[]; finding_ids: string[]; document_ids: string[] };

const AUDIENCES = ["Employees", "Business Associates", "Contractors", "Board / Leadership"];
const METHODS = ["Email", "Training", "Intranet", "Meeting"];

function fmtDate(value: string | null) {
  if (!value) return "Not set";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function PolicyPage() {
  const t = useSystemTerms();
  const [tab, setTab] = useState<Tab>("policies");
  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (requestedTab === "objectives" || requestedTab === "parties" || requestedTab === "risks" || requestedTab === "opportunities") setTab(requestedTab);
  }, []);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Policy | null>(null);
  const [history, setHistory] = useState<PolicyRevision[] | null>(null);
  const [objectiveEditing, setObjectiveEditing] = useState<Objective | null>(null);
  const [resultObjective, setResultObjective] = useState<Objective | null>(null);
  const [objectiveResults, setObjectiveResults] = useState<ObjectiveResult[] | null>(null);
  const [partyEditing, setPartyEditing] = useState<Party | null>(null);
  const [issueEditing, setIssueEditing] = useState<Issue | null>(null);
  const [riskEditing, setRiskEditing] = useState<Risk | null>(null);
  const [opportunityEditing, setOpportunityEditing] = useState<Opportunity | null>(null);
  const [actionOpportunity, setActionOpportunity] = useState<Opportunity | null>(null);
  const [opportunityActions, setOpportunityActions] = useState<OpportunityAction[] | null>(null);
  const [partyModal, setPartyModal] = useState<"party" | "issue">("party");
  const policies = useList<Policy>("/v1/policies");
  const objectives = useList<Objective>("/v1/objectives");
  const parties = useList<Party>("/v1/parties");
  const issues = useList<Issue>("/v1/issues");
  const risks = useList<Risk>("/v1/risks");
  const opps = useList<Opportunity>("/v1/opportunities");

  return (
    <div>
      <PageHeader
        title="Context, Leadership & Planning"
        subtitle={t.planningSubtitle}
      />
      <div className="mb-4 flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`rounded-md px-3 py-1.5 text-sm ${tab === id ? "bg-white font-medium shadow-sm" : "text-slate-500"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "policies" && (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            <PrimaryButton color="blue" onClick={() => setOpen(true)}>
              + Add Policy
            </PrimaryButton>
            <GhostButton>↑ AI Import from Document</GhostButton>
            <PrimaryButton
              onClick={async () => {
                await api("/v1/policies/auto-generate", { method: "POST", body: JSON.stringify({ standard: t.standard }) });
                policies.reload();
              }}
            >
              ✦ Auto-Generate Policies with AI
            </PrimaryButton>
          </div>
          {policies.data.length === 0 ? (
            <EmptyState icon="📄" label="No policies yet." />
          ) : (
            <ul className="space-y-2">
              {policies.data.map((p) => (
                <li key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-slate-900">{p.title}</h2>
                        <StatusBadge value={p.status.replaceAll("_", " ")} />
                      </div>
                      <p className="mt-1 text-sm text-slate-500">
                        Version {p.version || "Not set"} · Approved: {fmtDate(p.approval_date)} · Review: {fmtDate(p.review_date)}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">Owner: {p.owner || "Not assigned"}</p>
                    </div>
                    <div className="text-right text-xs text-slate-400">{p.policy_number || "No policy number"} · §{p.clause_code || "5.2"}</div>
                  </div>
                  <div className="mt-4 grid gap-2 text-xs sm:grid-cols-4">
                    <AuditStep label="Policy exists" complete={Boolean(p.body)} />
                    <AuditStep label="Approved" complete={Boolean(p.approver && p.approval_date)} />
                    <AuditStep label="Communicated" complete={Boolean(p.communicated_date && p.communicated_to.length)} />
                    <AuditStep label="Evidence available" complete={Boolean(p.attached_document)} />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    <button className="text-sm font-medium text-blue-600" onClick={() => { setOpen(true); setEditing(p); }}>View</button>
                    <button className="text-sm font-medium text-blue-600" onClick={() => { setOpen(true); setEditing(p); }}>Edit</button>
                    <button className="text-sm font-medium text-slate-500" onClick={async () => setHistory(await api<PolicyRevision[]>(`/v1/policies/${p.id}/history`))}>History</button>
                    <button className="text-sm font-medium text-slate-500" onClick={() => alert(p.attached_document ? `Evidence: ${p.attached_document}` : "No evidence document attached.")}>Documents</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {tab === "objectives" && (
        <ObjectiveBoard
          objectives={objectives.data}
          onAdd={() => { setObjectiveEditing(null); setOpen(true); }}
          onEdit={(objective) => { setObjectiveEditing(objective); setOpen(true); }}
          onAddResult={(objective) => setResultObjective(objective)}
          onHistory={async (objective) => setObjectiveResults(await api<ObjectiveResult[]>(`/v1/objectives/${objective.id}/results`))}
        />
      )}
      {tab === "parties" && <PartyIssueBoard parties={parties.data} issues={issues.data} onAddParty={() => { setPartyModal("party"); setPartyEditing(null); setOpen(true); }} onEditParty={(party) => { setPartyModal("party"); setPartyEditing(party); setOpen(true); }} onAddIssue={() => { setPartyModal("issue"); setIssueEditing(null); setOpen(true); }} onEditIssue={(issue) => { setPartyModal("issue"); setIssueEditing(issue); setOpen(true); }} />}
      {tab === "risks" && <RiskBoard risks={risks.data} onAdd={() => { setRiskEditing(null); setOpen(true); }} onEdit={(risk) => { setRiskEditing(risk); setOpen(true); }} />}
      {tab === "opportunities" && <OpportunityBoard opportunities={opps.data} onAdd={() => { setOpportunityEditing(null); setOpen(true); }} onEdit={(opportunity) => { setOpportunityEditing(opportunity); setOpen(true); }} onAddAction={(opportunity) => setActionOpportunity(opportunity)} onHistory={async (opportunity) => setOpportunityActions(await api<OpportunityAction[]>(`/v1/opportunities/${opportunity.id}/actions`))} />}

      <Modal open={open} title={tab === "policies" ? (editing ? "Edit Policy" : "Add Policy") : `New ${tab}`} onClose={() => { setOpen(false); setEditing(null); }}>
        {tab === "policies" ? <PolicyForm
          initial={editing}
          onCancel={() => { setOpen(false); setEditing(null); }}
          onSave={async (body) => {
            await api(editing ? `/v1/policies/${editing.id}` : "/v1/policies", { method: editing ? "PUT" : "POST", body: JSON.stringify(body) });
            setOpen(false);
            setEditing(null);
            policies.reload();
          }}
        /> : tab === "objectives" ? <ObjectiveForm
          initial={objectiveEditing}
          onCancel={() => setOpen(false)}
          onSave={async (body) => { await api(objectiveEditing ? `/v1/objectives/${objectiveEditing.id}` : "/v1/objectives", { method: objectiveEditing ? "PUT" : "POST", body: JSON.stringify(body) }); setOpen(false); objectives.reload(); }}
        /> : tab === "parties" ? partyModal === "party" ? <PartyForm initial={partyEditing} onCancel={() => setOpen(false)} onSave={async (body) => { await api(partyEditing ? `/v1/parties/${partyEditing.id}` : "/v1/parties", { method: partyEditing ? "PUT" : "POST", body: JSON.stringify(body) }); setOpen(false); parties.reload(); }} /> : <IssueForm initial={issueEditing} onCancel={() => setOpen(false)} onSave={async (body) => { await api(issueEditing ? `/v1/issues/${issueEditing.id}` : "/v1/issues", { method: issueEditing ? "PUT" : "POST", body: JSON.stringify(body) }); setOpen(false); issues.reload(); }} /> : tab === "risks" ? <RiskForm initial={riskEditing} onCancel={() => setOpen(false)} onSave={async (body) => { await api(riskEditing ? `/v1/risks/${riskEditing.id}` : "/v1/risks", { method: riskEditing ? "PUT" : "POST", body: JSON.stringify(body) }); setOpen(false); risks.reload(); }} /> : tab === "opportunities" ? <OpportunityForm initial={opportunityEditing} onCancel={() => setOpen(false)} onSave={async (body) => { await api(opportunityEditing ? `/v1/opportunities/${opportunityEditing.id}` : "/v1/opportunities", { method: opportunityEditing ? "PUT" : "POST", body: JSON.stringify(body) }); setOpen(false); opps.reload(); }} /> : <QuickForm
          tab={tab}
          onCancel={() => setOpen(false)}
          onSave={async (path, body) => {
            await api(path, { method: "POST", body: JSON.stringify(body) });
            setOpen(false);
            policies.reload();
            objectives.reload();
            parties.reload();
            issues.reload();
            risks.reload();
            opps.reload();
          }}
        />}
      </Modal>
      <Modal open={Boolean(history)} title="Policy History" onClose={() => setHistory(null)}>
        {history?.length ? <ul className="space-y-2">{history.map((revision) => <li key={revision.id} className="rounded-lg border border-slate-200 p-3 text-sm"><div className="font-medium">Version {revision.version || "Not set"} · {revision.snapshot.title || "Policy"}</div><div className="mt-1 text-slate-500">Changed by {revision.changed_by || "Unknown"} · {revision.created_at ? fmtDate(revision.created_at.slice(0, 10)) : "Unknown date"}</div></li>)}</ul> : <p className="text-sm text-slate-500">No saved revisions yet. The first revision is recorded when this policy is edited.</p>}
      </Modal>
      <Modal open={Boolean(objectiveResults)} title="Objective Result History" onClose={() => setObjectiveResults(null)}>
        {objectiveResults?.length ? <div className="overflow-hidden rounded-lg border border-slate-200"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr><th className="px-3 py-2">Period</th><th className="px-3 py-2">Actual</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Comments</th></tr></thead><tbody>{objectiveResults.map((result) => <tr key={result.id} className="border-t"><td className="px-3 py-2">{result.period}</td><td className="px-3 py-2">{result.actual_value}</td><td className="px-3 py-2">{result.status.replaceAll("_", " ")}</td><td className="px-3 py-2">{result.comments || "—"}</td></tr>)}</tbody></table></div> : <p className="text-sm text-slate-500">No historical results recorded yet.</p>}
      </Modal>
      <Modal open={Boolean(resultObjective)} title="Add KPI Result" onClose={() => setResultObjective(null)}>
        {resultObjective ? <ResultForm objective={resultObjective} onCancel={() => setResultObjective(null)} onSave={async (body) => { await api(`/v1/objectives/${resultObjective.id}/results`, { method: "POST", body: JSON.stringify(body) }); setResultObjective(null); objectives.reload(); }} /> : null}
      </Modal>
      <Modal open={Boolean(opportunityActions)} title="Opportunity Actions" onClose={() => setOpportunityActions(null)}>
        {opportunityActions?.length ? <ul className="space-y-2">{opportunityActions.map((item) => <li key={item.id} className="rounded-lg border border-slate-200 p-3 text-sm"><div className="font-medium">{item.action}</div><div className="mt-1 text-slate-500">{item.responsible_person || "Unassigned"} · Due {item.due_date ? fmtDate(item.due_date) : "Not set"} · {item.completion}% complete</div></li>)}</ul> : <p className="text-sm text-slate-500">No actions recorded yet.</p>}
      </Modal>
      <Modal open={Boolean(actionOpportunity)} title="Add Opportunity Action" onClose={() => setActionOpportunity(null)}>
        {actionOpportunity ? <OpportunityActionForm onCancel={() => setActionOpportunity(null)} onSave={async (body) => { await api(`/v1/opportunities/${actionOpportunity.id}/actions`, { method: "POST", body: JSON.stringify(body) }); setActionOpportunity(null); opps.reload(); }} /> : null}
      </Modal>
    </div>
  );
}

function ObjectiveBoard({ objectives, onAdd, onEdit, onAddResult, onHistory }: { objectives: Objective[]; onAdd: () => void; onEdit: (objective: Objective) => void; onAddResult: (objective: Objective) => void; onHistory: (objective: Objective) => void }) {
  return (
    <>
      <div className="mb-3"><PrimaryButton color="blue" onClick={onAdd}>+ Add Objective</PrimaryButton></div>
      {objectives.length === 0 ? <EmptyState icon="◎" label="No SMART objectives yet." /> : <div className="space-y-3">{objectives.map((objective) => {
        const target = objective.target_value ?? 0;
        const current = objective.current_value ?? objective.baseline ?? 0;
        const progress = target ? Math.min(100, Math.max(0, (current / target) * 100)) : 0;
        return <article key={objective.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{objective.objective_code || "Objective"}</div><h2 className="mt-1 font-semibold text-slate-900">{objective.title}</h2><p className="mt-1 text-sm text-slate-500">KPI: {objective.metric || "Not defined"} · Owner: {objective.owner || "Not assigned"}</p></div><StatusBadge value={objective.status.replaceAll("_", " ")} /></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-4"><Metric label="Baseline" value={objective.baseline} unit={objective.unit} /><Metric label="Target" value={objective.target_value} unit={objective.unit} /><Metric label="Current" value={objective.current_value} unit={objective.unit} /><Metric label="Due" value={objective.due_date ? fmtDate(objective.due_date) : "Not set"} /></div>
          <div className="mt-4"><div className="mb-1 flex justify-between text-xs text-slate-500"><span>Progress</span><span>{Math.round(progress)}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${progress}%` }} /></div></div>
          <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3 text-sm"><button className="font-medium text-blue-600" onClick={() => onEdit(objective)}>Edit</button><button className="font-medium text-blue-600" onClick={() => onAddResult(objective)}>Add result</button><button className="font-medium text-slate-500" onClick={() => onHistory(objective)}>History</button></div>
        </article>;
      })}</div>}
    </>
  );
}

function Metric({ label, value, unit }: { label: string; value: number | string | null; unit?: string | null }) {
  return <div className="rounded-lg bg-slate-50 px-3 py-2"><div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</div><div className="mt-1 text-sm font-semibold text-slate-800">{value === null || value === undefined ? "Not set" : value}{typeof value === "number" && unit ? ` ${unit}` : ""}</div></div>;
}

function useTraceability(initial?: Partial<Traceability> | null) {
  const [values, setValues] = useState({
    audit_requirement_ids: (initial?.audit_requirement_ids || []).join(", "),
    evidence_ids: (initial?.evidence_ids || []).join(", "),
    finding_ids: (initial?.finding_ids || []).join(", "),
    document_ids: (initial?.document_ids || []).join(", "),
  });
  const update = (key: keyof typeof values, value: string) => setValues((current) => ({ ...current, [key]: value }));
  const list = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);
  return {
    payload: Object.fromEntries(Object.entries(values).map(([key, value]) => [key, list(value)])),
    fields: <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3"><div className="mb-2 text-sm font-semibold text-slate-800">Audit traceability links</div><div className="grid gap-3 sm:grid-cols-2"><Field label="Audit requirement IDs"><input className={inputClass} value={values.audit_requirement_ids} onChange={(e) => update("audit_requirement_ids", e.target.value)} placeholder="5.2, 8.2" /></Field><Field label="Evidence IDs"><input className={inputClass} value={values.evidence_ids} onChange={(e) => update("evidence_ids", e.target.value)} placeholder="EV-019" /></Field><Field label="Finding IDs"><input className={inputClass} value={values.finding_ids} onChange={(e) => update("finding_ids", e.target.value)} placeholder="NC-003" /></Field><Field label="Document IDs"><input className={inputClass} value={values.document_ids} onChange={(e) => update("document_ids", e.target.value)} placeholder="DOC-023" /></Field></div></div>,
  };
}

function ObjectiveForm({ initial, onSave, onCancel }: { initial: Objective | null; onSave: (body: object) => void; onCancel: () => void }) {
  const t = useSystemTerms();
  const [form, setForm] = useState({ title: initial?.title || "", objective_code: initial?.objective_code || "", metric: initial?.metric || "", baseline: initial?.baseline?.toString() || "", target_value: initial?.target_value?.toString() || "", unit: initial?.unit || "%", measurement_method: initial?.measurement_method || "", owner: initial?.owner || "", start_date: initial?.start_date || "", due_date: initial?.due_date || "", review_frequency: initial?.review_frequency || "Monthly", current_value: initial?.current_value?.toString() || "", comments: initial?.comments || "", evidence: initial?.evidence || "", status: initial?.status || "on_track" });
  const traceability = useTraceability(initial);
  const [risks, setRisks] = useState((initial?.related_risks || []).join(", ")); const [opportunities, setOpportunities] = useState((initial?.related_opportunities || []).join(", ")); const [controls, setControls] = useState((initial?.related_controls || []).join(", "));
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value })); const list = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);
  return <form className="max-h-[75vh] space-y-4 overflow-y-auto pr-1" onSubmit={(event) => { event.preventDefault(); onSave({ ...form, baseline: form.baseline ? Number(form.baseline) : null, target_value: form.target_value ? Number(form.target_value) : null, current_value: form.current_value ? Number(form.current_value) : null, start_date: form.start_date || null, due_date: form.due_date || null, related_risks: list(risks), related_opportunities: list(opportunities), related_controls: list(controls) }); }}>
    <div className="grid gap-3 sm:grid-cols-2"><Field label="Objective"><input required className={inputClass} value={form.title} onChange={(e) => update("title", e.target.value)} placeholder={t.objectivePlaceholder} /></Field><Field label="Objective ID"><input className={inputClass} value={form.objective_code} onChange={(e) => update("objective_code", e.target.value)} placeholder="OBJ-001" /></Field><Field label="KPI / metric"><input required className={inputClass} value={form.metric} onChange={(e) => update("metric", e.target.value)} placeholder={t.isQms ? "Customer satisfaction %" : "Training completion rate"} /></Field><Field label="Unit"><input className={inputClass} value={form.unit} onChange={(e) => update("unit", e.target.value)} placeholder="%" /></Field><Field label="Baseline"><input type="number" step="any" className={inputClass} value={form.baseline} onChange={(e) => update("baseline", e.target.value)} /></Field><Field label="Target"><input required type="number" step="any" className={inputClass} value={form.target_value} onChange={(e) => update("target_value", e.target.value)} /></Field><Field label="Current"><input type="number" step="any" className={inputClass} value={form.current_value} onChange={(e) => update("current_value", e.target.value)} /></Field><Field label="Responsible person"><input className={inputClass} value={form.owner} onChange={(e) => update("owner", e.target.value)} /></Field><Field label="Start date"><input type="date" className={inputClass} value={form.start_date} onChange={(e) => update("start_date", e.target.value)} /></Field><Field label="Target date"><input type="date" className={inputClass} value={form.due_date} onChange={(e) => update("due_date", e.target.value)} /></Field><Field label="Review frequency"><select className={inputClass} value={form.review_frequency} onChange={(e) => update("review_frequency", e.target.value)}>{["Weekly", "Monthly", "Quarterly", "Semi-annual", "Annual"].map((value) => <option key={value}>{value}</option>)}</select></Field><Field label="Target status"><select className={inputClass} value={form.status} onChange={(e) => update("status", e.target.value)}>{["on_track", "at_risk", "off_track", "achieved"].map((value) => <option key={value}>{value.replaceAll("_", " ")}</option>)}</select></Field></div>
    <Field label="Measurement method"><textarea className={inputClass} rows={2} value={form.measurement_method} onChange={(e) => update("measurement_method", e.target.value)} /></Field><div className="grid gap-3 sm:grid-cols-3"><Field label="Related risks"><input className={inputClass} value={risks} onChange={(e) => setRisks(e.target.value)} /></Field><Field label="Related opportunities"><input className={inputClass} value={opportunities} onChange={(e) => setOpportunities(e.target.value)} /></Field><Field label="Related controls"><input className={inputClass} value={controls} onChange={(e) => setControls(e.target.value)} /></Field></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Comments"><textarea className={inputClass} rows={2} value={form.comments} onChange={(e) => update("comments", e.target.value)} /></Field><Field label="Evidence"><input className={inputClass} value={form.evidence} onChange={(e) => update("evidence", e.target.value)} placeholder="Training report Q1.xlsx" /></Field></div><div className="flex justify-end gap-2"><GhostButton onClick={onCancel}>Cancel</GhostButton><PrimaryButton type="submit" color="blue">Save Objective</PrimaryButton></div>
  </form>;
}

function PartyIssueBoard({ parties, issues, onAddParty, onEditParty, onAddIssue, onEditIssue }: { parties: Party[]; issues: Issue[]; onAddParty: () => void; onEditParty: (party: Party) => void; onAddIssue: () => void; onEditIssue: (issue: Issue) => void }) {
  const t = useSystemTerms();
  return <div className="space-y-8"><section><div className="mb-3 flex items-center justify-between"><div><h2 className="text-lg font-semibold text-slate-900">Interested Parties</h2><p className="text-sm text-slate-500">Needs, expectations, monitoring, and review evidence.</p></div><PrimaryButton color="blue" onClick={onAddParty}>+ Add Interested Party</PrimaryButton></div>{parties.length ? <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white"><table className="min-w-[1050px] w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{["Party", "Category", "Type", "Needs / expectations", t.relevanceLabel, "Monitoring", "Review", "Owner", "Traceability"].map((header) => <th key={header} className="px-4 py-3">{header}</th>)}</tr></thead><tbody>{parties.map((party) => <tr key={party.id} className="border-t border-slate-100"><td className="px-4 py-3 font-medium text-slate-900">{party.name}</td><td className="px-4 py-3">{party.category || "—"}</td><td className="px-4 py-3">{party.internal_external || "—"}</td><td className="max-w-xs px-4 py-3 text-slate-600">{party.needs || "—"}<br /><span className="text-xs text-slate-400">{party.expectations || ""}</span></td><td className="px-4 py-3">{party.abms_relevance || "—"}</td><td className="px-4 py-3">{party.monitoring_method || "—"}<br /><span className="text-xs text-slate-400">{party.review_frequency || ""}</span></td><td className="px-4 py-3">{party.next_review ? fmtDate(party.next_review) : "—"}</td><td className="px-4 py-3">{party.owner || "—"}</td><td className="px-4 py-3"><button className="font-medium text-blue-600" onClick={() => onEditParty(party)}>Edit</button><div className="mt-1 text-xs text-slate-400">{party.related_issue_ids.length} linked issue(s)</div></td></tr>)}</tbody></table></div> : <EmptyState label="No interested parties yet." />}</section><section><div className="mb-3 flex items-center justify-between"><div><h2 className="text-lg font-semibold text-slate-900">Organizational Issues</h2><p className="text-sm text-slate-500">Internal and external context linked to parties, risks, controls, opportunities, and objectives.</p></div><PrimaryButton onClick={onAddIssue}>+ Add Organizational Issue</PrimaryButton></div>{issues.length ? <div className="grid gap-3 md:grid-cols-2">{issues.map((issue) => <article key={issue.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex justify-between gap-3"><div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{issue.issue_code || "Issue"} · {issue.issue_type}</div><h3 className="mt-1 font-semibold text-slate-900">{issue.title}</h3></div><button className="text-sm font-medium text-blue-600" onClick={() => onEditIssue(issue)}>Edit</button></div><p className="mt-2 text-sm text-slate-600">{issue.description || "No description"}</p><div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500"><span>Function: {issue.relevant_function || "—"}</span><span>Impact: {issue.impact || "—"}</span><span>{t.acronym}: {issue.abms_relevance || "—"}</span><span>Review: {issue.review_date ? fmtDate(issue.review_date) : "—"}</span></div><div className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-400">Party {issue.related_party_ids.length} · Risk {issue.related_risk_ids.length} · Opportunity {issue.related_opportunity_ids.length} · Control {issue.related_control_ids.length} · Objective {issue.related_objective_ids.length}</div></article>)}</div> : <EmptyState label="No organizational issues yet." />}</section></div>;
}

function riskTone(score: number | null) {
  if (!score) return "bg-slate-100 text-slate-400";
  if (score >= 16) return "bg-red-500 text-white";
  if (score >= 10) return "bg-orange-400 text-white";
  if (score >= 5) return "bg-yellow-300 text-slate-800";
  return "bg-emerald-400 text-white";
}

function RiskBoard({ risks, onAdd, onEdit }: { risks: Risk[]; onAdd: () => void; onEdit: (risk: Risk) => void }) {
  const t = useSystemTerms();
  return <div className="space-y-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">{t.isQms ? "Risk Register" : "Bribery Risk Register"}</h2><p className="text-sm text-slate-500">{t.isQms ? "Assess risks and opportunities, controls, inherent exposure, and residual risk." : "Assess bribery scenarios, controls, inherent exposure, and residual risk."}</p></div><PrimaryButton color="blue" onClick={onAdd}>{t.isQms ? "+ Assess Risk" : "+ Assess Bribery Risk"}</PrimaryButton></div><div className="grid gap-5 xl:grid-cols-[1fr_310px]"><div className="space-y-3">{risks.length ? risks.map((risk) => <article key={risk.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{risk.risk_code || "Risk"} · {risk.process || "Unassigned process"}</div><h3 className="mt-1 font-semibold text-slate-900">{risk.title}</h3><p className="mt-1 text-sm text-slate-500">{risk.scenario || "No scenario described"}</p></div><StatusBadge value={risk.status || "open"} /></div><div className="mt-4 grid gap-2 sm:grid-cols-4"><Score label="Inherent" value={risk.inherent_score} likelihood={risk.inherent_likelihood} impact={risk.inherent_impact} /><Score label="Controls" value={risk.existing_controls.length} /><Score label="Residual" value={risk.residual_score} likelihood={risk.residual_likelihood} impact={risk.residual_impact} /><Score label="Review" value={risk.review_date ? fmtDate(risk.review_date) : "Not set"} /></div><div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3 text-sm"><button className="font-medium text-blue-600" onClick={() => onEdit(risk)}>Edit assessment</button><span className="text-slate-400">Owner: {risk.owner || "Not assigned"}</span><span className="text-slate-400">Treatment: {risk.treatment || "Not set"}</span></div></article>) : <EmptyState icon="⚠" label={t.isQms ? "No risks assessed yet." : "No bribery risks assessed yet."} />}</div><HeatMap risks={risks} /></div></div>;
}

function Score({ label, value, likelihood, impact }: { label: string; value: number | string | null; likelihood?: number | null; impact?: number | null }) { return <div className="rounded-lg bg-slate-50 px-3 py-2"><div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</div><div className="mt-1 text-sm font-semibold text-slate-800">{value ?? "Not set"}{likelihood && impact ? <span className="ml-1 text-xs font-normal text-slate-400">({likelihood} × {impact})</span> : null}</div></div>; }

function HeatMap({ risks }: { risks: Risk[] }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><h3 className="font-semibold text-slate-900">Residual risk heat map</h3><p className="mb-3 mt-1 text-xs text-slate-500">Likelihood x Impact</p><div className="grid grid-cols-6 gap-1 text-center text-[10px]"><span /><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>{[5, 4, 3, 2, 1].map((likelihood) => <Fragment key={likelihood}><span className="flex items-center justify-center font-semibold">{likelihood}</span>{[1, 2, 3, 4, 5].map((impact) => { const score = likelihood * impact; const count = risks.filter((risk) => risk.residual_likelihood === likelihood && risk.residual_impact === impact).length; return <div key={impact} className={`flex aspect-square items-center justify-center rounded ${riskTone(score)}`} title={`Score ${score}`}>{count || ""}</div>; })}</Fragment>)}</div><div className="mt-3 flex flex-wrap gap-2 text-[10px]"><span className="text-emerald-700">● Low</span><span className="text-yellow-700">● Medium</span><span className="text-orange-700">● High</span><span className="text-red-700">● Critical</span></div></div>;
}

function RiskForm({ initial, onSave, onCancel }: { initial: Risk | null; onSave: (body: object) => void; onCancel: () => void }) {
  const t = useSystemTerms();
  const [step, setStep] = useState(1);
  const traceability = useTraceability(initial);
  const [form, setForm] = useState({ risk_code: initial?.risk_code || "", title: initial?.title || "", process: initial?.process || "", activity: initial?.activity || "", location: initial?.location || "", business_associate: initial?.business_associate || "", transaction_type: initial?.transaction_type || "", scenario: initial?.scenario || "", involved_parties: initial?.involved_parties || "", bribery_location: initial?.bribery_location || "", bribery_form: initial?.bribery_form || "", inherent_likelihood: initial?.inherent_likelihood?.toString() || "3", inherent_impact: initial?.inherent_impact?.toString() || "3", residual_likelihood: initial?.residual_likelihood?.toString() || "2", residual_impact: initial?.residual_impact?.toString() || "2", treatment: initial?.treatment || "Reduce", treatment_plan: initial?.treatment_plan || "", owner: initial?.owner || "", review_date: initial?.review_date || "", evidence: initial?.evidence || "", status: initial?.status || "open" });
  const [factors, setFactors] = useState(initial?.risk_factors || []); const [controls, setControls] = useState(initial?.existing_controls || []); const [parties, setParties] = useState((initial?.related_party_ids || []).join(", ")); const [issues, setIssues] = useState((initial?.related_issue_ids || []).join(", ")); const [relatedControls, setRelatedControls] = useState((initial?.related_control_ids || []).join(", ")); const [objectives, setObjectives] = useState((initial?.related_objective_ids || []).join(", ")); const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value })); const list = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);
  const factorOptions = t.isQms
    ? ["Customer requirements", "Design complexity", "Supplier dependence", "Process capability", "Resource availability", "Regulatory change", "Technology change", "Contractual obligations", "Safety / liability", "Reputation"]
    : ["Country / geography", "Sector", "Government interaction", "Transaction value", "Business associate", "Use of intermediaries", "Procurement", "Gifts / hospitality", "Donations / sponsorships", "Political exposure"];
  const toggle = (items: string[], setItems: (items: string[]) => void, item: string) => setItems(items.includes(item) ? items.filter((value) => value !== item) : [...items, item]);
  const fields = step === 1 ? <div className="grid gap-3 sm:grid-cols-2"><Field label="Process"><input className={inputClass} value={form.process} onChange={(e) => update("process", e.target.value)} placeholder="Procurement" /></Field><Field label="Activity"><input className={inputClass} value={form.activity} onChange={(e) => update("activity", e.target.value)} /></Field><Field label="Location"><input className={inputClass} value={form.location} onChange={(e) => update("location", e.target.value)} /></Field><Field label={t.isQms ? "External provider" : "Business Associate"}><input className={inputClass} value={form.business_associate} onChange={(e) => update("business_associate", e.target.value)} /></Field><Field label="Transaction type"><input className={inputClass} value={form.transaction_type} onChange={(e) => update("transaction_type", e.target.value)} /></Field></div> : step === 2 ? <div className="space-y-3"><Field label="Risk title"><input required className={inputClass} value={form.title} onChange={(e) => update("title", e.target.value)} placeholder={t.isQms ? "Nonconforming material from supplier" : "Bribery through third-party intermediary"} /></Field><Field label="What could happen?"><textarea className={inputClass} rows={2} value={form.scenario} onChange={(e) => update("scenario", e.target.value)} /></Field><Field label="Who could be involved?"><textarea className={inputClass} rows={2} value={form.involved_parties} onChange={(e) => update("involved_parties", e.target.value)} /></Field><Field label={t.isQms ? "Where could the risk occur?" : "Where could bribery occur?"}><input className={inputClass} value={form.bribery_location} onChange={(e) => update("bribery_location", e.target.value)} /></Field><Field label="What form could it take?"><input className={inputClass} value={form.bribery_form} onChange={(e) => update("bribery_form", e.target.value)} placeholder={t.isQms ? "Defect escape, rework, recall, downtime" : "Kickback, facilitation payment, gift"} /></Field></div> : step === 3 ? <div><div className="mb-2 text-sm font-semibold text-slate-700">Risk factors</div><div className="grid gap-2 sm:grid-cols-2">{factorOptions.map((factor) => <label key={factor} className="text-sm text-slate-600"><input type="checkbox" className="mr-2" checked={factors.includes(factor)} onChange={() => toggle(factors, setFactors, factor)} />{factor}</label>)}</div></div> : step === 4 ? <div className="grid gap-3 sm:grid-cols-2"><Field label="Inherent likelihood (1-5)"><input type="number" min="1" max="5" required className={inputClass} value={form.inherent_likelihood} onChange={(e) => update("inherent_likelihood", e.target.value)} /></Field><Field label="Inherent impact (1-5)"><input type="number" min="1" max="5" required className={inputClass} value={form.inherent_impact} onChange={(e) => update("inherent_impact", e.target.value)} /></Field><div className="sm:col-span-2 text-sm text-slate-500">Inherent score: <strong>{Number(form.inherent_likelihood) * Number(form.inherent_impact)}</strong></div></div> : step === 5 ? <div><Field label="Existing controls (one per line)"><textarea className={inputClass} rows={7} value={controls.join("\n")} onChange={(e) => setControls(e.target.value.split("\n").map((value) => value.trim()).filter(Boolean))} placeholder="Due diligence approval\nSegregation of duties\nPayment approval threshold" /></Field></div> : step === 6 ? <div className="grid gap-3 sm:grid-cols-2"><Field label="Residual likelihood (1-5)"><input type="number" min="1" max="5" required className={inputClass} value={form.residual_likelihood} onChange={(e) => update("residual_likelihood", e.target.value)} /></Field><Field label="Residual impact (1-5)"><input type="number" min="1" max="5" required className={inputClass} value={form.residual_impact} onChange={(e) => update("residual_impact", e.target.value)} /></Field><div className="sm:col-span-2 text-sm text-slate-500">Residual score: <strong>{Number(form.residual_likelihood) * Number(form.residual_impact)}</strong></div></div> : <div className="space-y-3"><div className="grid gap-3 sm:grid-cols-2"><Field label="Treatment"><select className={inputClass} value={form.treatment} onChange={(e) => update("treatment", e.target.value)}>{["Accept", "Reduce", "Transfer", "Avoid"].map((value) => <option key={value}>{value}</option>)}</select></Field><Field label="Risk status"><select className={inputClass} value={form.status} onChange={(e) => update("status", e.target.value)}>{["open", "controlled", "requires_action", "accepted"].map((value) => <option key={value}>{value.replaceAll("_", " ")}</option>)}</select></Field><Field label="Owner"><input className={inputClass} value={form.owner} onChange={(e) => update("owner", e.target.value)} /></Field><Field label="Review date"><input type="date" className={inputClass} value={form.review_date} onChange={(e) => update("review_date", e.target.value)} /></Field></div><Field label="Treatment plan"><textarea className={inputClass} rows={3} value={form.treatment_plan} onChange={(e) => update("treatment_plan", e.target.value)} /></Field><Field label="Evidence"><input className={inputClass} value={form.evidence} onChange={(e) => update("evidence", e.target.value)} /></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Related party IDs"><input className={inputClass} value={parties} onChange={(e) => setParties(e.target.value)} /></Field><Field label="Related issue IDs"><input className={inputClass} value={issues} onChange={(e) => setIssues(e.target.value)} /></Field><Field label="Related control IDs"><input className={inputClass} value={relatedControls} onChange={(e) => setRelatedControls(e.target.value)} /></Field><Field label="Related objective IDs"><input className={inputClass} value={objectives} onChange={(e) => setObjectives(e.target.value)} /></Field></div></div>;
  return <form className="max-h-[75vh] space-y-4 overflow-y-auto pr-1" onSubmit={(event) => { event.preventDefault(); if (step < 7) { setStep(step + 1); return; } onSave({ ...form, inherent_likelihood: Number(form.inherent_likelihood), inherent_impact: Number(form.inherent_impact), residual_likelihood: Number(form.residual_likelihood), residual_impact: Number(form.residual_impact), review_date: form.review_date || null, risk_factors: factors, existing_controls: controls, related_party_ids: list(parties), related_issue_ids: list(issues), related_control_ids: list(relatedControls), related_objective_ids: list(objectives) }); }}><div className="flex flex-wrap gap-1">{["Identify", "Scenario", "Factors", "Inherent", "Controls", "Residual", "Treatment"].map((label, index) => <span key={label} className={`rounded-full px-2 py-1 text-[10px] font-semibold uppercase ${index + 1 === step ? "bg-blue-600 text-white" : index + 1 < step ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"}`}>{index + 1}. {label}</span>)}</div>{fields}<div className="flex justify-between gap-2"><GhostButton onClick={() => step > 1 ? setStep(step - 1) : onCancel()}>{step > 1 ? "Back" : "Cancel"}</GhostButton><PrimaryButton type="submit" color="blue">{step < 7 ? "Next" : "Save Risk"}</PrimaryButton></div></form>;
}

function OpportunityBoard({ opportunities, onAdd, onEdit, onAddAction, onHistory }: { opportunities: Opportunity[]; onAdd: () => void; onEdit: (opportunity: Opportunity) => void; onAddAction: (opportunity: Opportunity) => void; onHistory: (opportunity: Opportunity) => void }) {
  const t = useSystemTerms();
  return <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">{t.opportunitiesTitle}</h2><p className="text-sm text-slate-500">Turn risk, audit, and monitoring insights into owned improvement actions.</p></div><PrimaryButton color="blue" onClick={onAdd}>+ Add Opportunity</PrimaryButton></div>{opportunities.length ? <div className="grid gap-3 md:grid-cols-2">{opportunities.map((opportunity) => <article key={opportunity.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{opportunity.opportunity_code || "Opportunity"} · {opportunity.source || "Unspecified source"}</div><h3 className="mt-1 font-semibold text-slate-900">{opportunity.title}</h3></div><StatusBadge value={opportunity.status.replaceAll("_", " ")} /></div><p className="mt-2 text-sm text-slate-600">{opportunity.description || "No description"}</p><div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500"><span>Benefit: {opportunity.expected_benefit || "—"}</span><span>Priority: {opportunity.priority}</span><span>Owner: {opportunity.owner || "—"}</span><span>Target: {opportunity.target_date ? fmtDate(opportunity.target_date) : "—"}</span></div><div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">Action: {opportunity.action || "No action defined"}</div><div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3 text-sm"><button className="font-medium text-blue-600" onClick={() => onEdit(opportunity)}>Edit</button><button className="font-medium text-blue-600" onClick={() => onAddAction(opportunity)}>Add action</button><button className="font-medium text-slate-500" onClick={() => onHistory(opportunity)}>Action history</button></div></article>)}</div> : <EmptyState icon="↗" label={t.isQms ? "No improvement opportunities yet." : "No ABMS improvement opportunities yet."} />}</div>;
}

function OpportunityForm({ initial, onSave, onCancel }: { initial: Opportunity | null; onSave: (body: object) => void; onCancel: () => void }) {
  const [form, setForm] = useState({ opportunity_code: initial?.opportunity_code || "", title: initial?.title || "", source: initial?.source || "Risk Assessment", description: initial?.description || "", expected_benefit: initial?.expected_benefit || "", action: initial?.action || "", owner: initial?.owner || "", priority: initial?.priority || "medium", target_date: initial?.target_date || "", status: initial?.status || "open", evidence: initial?.evidence || "" });
  const traceability = useTraceability(initial);
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));
  return <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSave({ ...form, target_date: form.target_date || null }); }}><div className="grid gap-3 sm:grid-cols-2"><Field label="Opportunity"><input required className={inputClass} value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="Automate third-party due diligence" /></Field><Field label="Opportunity ID"><input className={inputClass} value={form.opportunity_code} onChange={(e) => update("opportunity_code", e.target.value)} placeholder="OP-001" /></Field><Field label="Source"><input className={inputClass} value={form.source} onChange={(e) => update("source", e.target.value)} placeholder="Risk Assessment" /></Field><Field label="Owner"><input className={inputClass} value={form.owner} onChange={(e) => update("owner", e.target.value)} placeholder="Compliance Manager" /></Field><Field label="Priority"><select className={inputClass} value={form.priority} onChange={(e) => update("priority", e.target.value)}><option>low</option><option>medium</option><option>high</option></select></Field><Field label="Status"><select className={inputClass} value={form.status} onChange={(e) => update("status", e.target.value)}><option>open</option><option>in_progress</option><option>completed</option><option>deferred</option></select></Field><Field label="Target date"><input type="date" className={inputClass} value={form.target_date} onChange={(e) => update("target_date", e.target.value)} /></Field><Field label="Evidence"><input className={inputClass} value={form.evidence} onChange={(e) => update("evidence", e.target.value)} /></Field></div><Field label="Description"><textarea className={inputClass} rows={3} value={form.description} onChange={(e) => update("description", e.target.value)} /></Field><Field label="Expected benefit"><textarea className={inputClass} rows={2} value={form.expected_benefit} onChange={(e) => update("expected_benefit", e.target.value)} /></Field><Field label="Action"><textarea required className={inputClass} rows={2} value={form.action} onChange={(e) => update("action", e.target.value)} placeholder="Implement third-party screening workflow" /></Field><div className="flex justify-end gap-2"><GhostButton onClick={onCancel}>Cancel</GhostButton><PrimaryButton type="submit" color="blue">Save Opportunity</PrimaryButton></div></form>;
}

function OpportunityActionForm({ onSave, onCancel }: { onSave: (body: object) => void; onCancel: () => void }) {
  const [form, setForm] = useState({ action: "", responsible_person: "", due_date: "", evidence: "", completion: "0", status: "open" }); const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));
  return <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); onSave({ ...form, due_date: form.due_date || null, completion: Number(form.completion) }); }}><Field label="Action"><textarea required className={inputClass} rows={3} value={form.action} onChange={(e) => update("action", e.target.value)} placeholder="Configure screening workflow" /></Field><Field label="Responsible person"><input className={inputClass} value={form.responsible_person} onChange={(e) => update("responsible_person", e.target.value)} /></Field><Field label="Due date"><input type="date" className={inputClass} value={form.due_date} onChange={(e) => update("due_date", e.target.value)} /></Field><Field label="Completion %"><input type="number" min="0" max="100" className={inputClass} value={form.completion} onChange={(e) => update("completion", e.target.value)} /></Field><Field label="Evidence"><input className={inputClass} value={form.evidence} onChange={(e) => update("evidence", e.target.value)} /></Field><Field label="Status"><select className={inputClass} value={form.status} onChange={(e) => update("status", e.target.value)}><option>open</option><option>in_progress</option><option>completed</option></select></Field><div className="flex justify-end gap-2"><GhostButton onClick={onCancel}>Cancel</GhostButton><PrimaryButton type="submit" color="blue">Save Action</PrimaryButton></div></form>;
}

function PartyForm({ initial, onSave, onCancel }: { initial: Party | null; onSave: (body: object) => void; onCancel: () => void }) {
  const t = useSystemTerms();
  const [form, setForm] = useState({ name: initial?.name || "", category: initial?.category || "", party_type: initial?.party_type || "", internal_external: initial?.internal_external || "External", needs: initial?.needs || "", expectations: initial?.expectations || "", applicable_requirements: initial?.applicable_requirements || "", abms_relevance: initial?.abms_relevance || "High", influence: initial?.influence || "High", risk_relevance: initial?.risk_relevance || "High", monitoring_method: initial?.monitoring_method || "", review_frequency: initial?.review_frequency || "Annual", owner: initial?.owner || "", evidence: initial?.evidence || "", last_review: initial?.last_review || "", next_review: initial?.next_review || "" });
  const traceability = useTraceability(initial);
  const [issues, setIssues] = useState((initial?.related_issue_ids || []).join(", ")); const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value })); const list = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);
  return <form className="max-h-[75vh] space-y-4 overflow-y-auto pr-1" onSubmit={(event) => { event.preventDefault(); onSave({ ...form, last_review: form.last_review || null, next_review: form.next_review || null, related_issue_ids: list(issues) }); }}><div className="grid gap-3 sm:grid-cols-2"><Field label="Interested party"><input required className={inputClass} value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="Government authorities" /></Field><Field label="Category"><input className={inputClass} value={form.category} onChange={(e) => update("category", e.target.value)} placeholder="Regulator, customer, supplier" /></Field><Field label="Internal / External"><select className={inputClass} value={form.internal_external} onChange={(e) => update("internal_external", e.target.value)}><option>Internal</option><option>External</option></select></Field><Field label="Party type"><input className={inputClass} value={form.party_type} onChange={(e) => update("party_type", e.target.value)} /></Field><Field label={t.relevanceLabel}><select className={inputClass} value={form.abms_relevance} onChange={(e) => update("abms_relevance", e.target.value)}><option>High</option><option>Medium</option><option>Low</option></select></Field><Field label="Influence"><select className={inputClass} value={form.influence} onChange={(e) => update("influence", e.target.value)}><option>High</option><option>Medium</option><option>Low</option></select></Field><Field label="Risk relevance"><select className={inputClass} value={form.risk_relevance} onChange={(e) => update("risk_relevance", e.target.value)}><option>High</option><option>Medium</option><option>Low</option></select></Field><Field label="Owner"><input className={inputClass} value={form.owner} onChange={(e) => update("owner", e.target.value)} /></Field></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Needs"><textarea className={inputClass} rows={2} value={form.needs} onChange={(e) => update("needs", e.target.value)} /></Field><Field label="Expectations"><textarea className={inputClass} rows={2} value={form.expectations} onChange={(e) => update("expectations", e.target.value)} /></Field><Field label="Applicable requirements"><textarea className={inputClass} rows={2} value={form.applicable_requirements} onChange={(e) => update("applicable_requirements", e.target.value)} /></Field><Field label="Monitoring method"><textarea className={inputClass} rows={2} value={form.monitoring_method} onChange={(e) => update("monitoring_method", e.target.value)} /></Field></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Review frequency"><input className={inputClass} value={form.review_frequency} onChange={(e) => update("review_frequency", e.target.value)} /></Field><Field label="Evidence"><input className={inputClass} value={form.evidence} onChange={(e) => update("evidence", e.target.value)} /></Field><Field label="Last review"><input type="date" className={inputClass} value={form.last_review} onChange={(e) => update("last_review", e.target.value)} /></Field><Field label="Next review"><input type="date" className={inputClass} value={form.next_review} onChange={(e) => update("next_review", e.target.value)} /></Field><Field label="Related issue IDs"><input className={inputClass} value={issues} onChange={(e) => setIssues(e.target.value)} placeholder="ISS-001, ISS-002" /></Field></div><div className="flex justify-end gap-2"><GhostButton onClick={onCancel}>Cancel</GhostButton><PrimaryButton type="submit" color="blue">Save Party</PrimaryButton></div></form>;
}

function IssueForm({ initial, onSave, onCancel }: { initial: Issue | null; onSave: (body: object) => void; onCancel: () => void }) {
  const t = useSystemTerms();
  const [form, setForm] = useState({ issue_code: initial?.issue_code || "", issue_type: initial?.issue_type || "internal", title: initial?.title || "", description: initial?.description || "", relevant_function: initial?.relevant_function || "", impact: initial?.impact || "", abms_relevance: initial?.abms_relevance || "High", source: initial?.source || "", review_date: initial?.review_date || "", owner: initial?.owner || "", evidence: initial?.evidence || "" });
  const traceability = useTraceability(initial);
  const [party, setParty] = useState((initial?.related_party_ids || []).join(", ")); const [risk, setRisk] = useState((initial?.related_risk_ids || []).join(", ")); const [opportunity, setOpportunity] = useState((initial?.related_opportunity_ids || []).join(", ")); const [control, setControl] = useState((initial?.related_control_ids || []).join(", ")); const [objective, setObjective] = useState((initial?.related_objective_ids || []).join(", ")); const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value })); const list = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);
  return <form className="max-h-[75vh] space-y-4 overflow-y-auto pr-1" onSubmit={(event) => { event.preventDefault(); onSave({ ...form, review_date: form.review_date || null, related_party_ids: list(party), related_risk_ids: list(risk), related_opportunity_ids: list(opportunity), related_control_ids: list(control), related_objective_ids: list(objective) }); }}><div className="grid gap-3 sm:grid-cols-2"><Field label="Issue title"><input required className={inputClass} value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="Procurement practices" /></Field><Field label="Issue ID"><input className={inputClass} value={form.issue_code} onChange={(e) => update("issue_code", e.target.value)} placeholder="ISS-001" /></Field><Field label="Issue type"><select className={inputClass} value={form.issue_type} onChange={(e) => update("issue_type", e.target.value)}><option value="internal">Internal</option><option value="external">External</option></select></Field><Field label="Relevant function"><input className={inputClass} value={form.relevant_function} onChange={(e) => update("relevant_function", e.target.value)} /></Field><Field label={t.relevanceLabel}><select className={inputClass} value={form.abms_relevance} onChange={(e) => update("abms_relevance", e.target.value)}><option>High</option><option>Medium</option><option>Low</option></select></Field><Field label="Owner"><input className={inputClass} value={form.owner} onChange={(e) => update("owner", e.target.value)} /></Field><Field label="Review date"><input type="date" className={inputClass} value={form.review_date} onChange={(e) => update("review_date", e.target.value)} /></Field><Field label="Source"><input className={inputClass} value={form.source} onChange={(e) => update("source", e.target.value)} placeholder="Risk workshop, audit, stakeholder review" /></Field></div><Field label="Description"><textarea className={inputClass} rows={3} value={form.description} onChange={(e) => update("description", e.target.value)} /></Field><Field label="Impact"><textarea className={inputClass} rows={2} value={form.impact} onChange={(e) => update("impact", e.target.value)} /></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Evidence"><input className={inputClass} value={form.evidence} onChange={(e) => update("evidence", e.target.value)} /></Field><Field label="Related party IDs"><input className={inputClass} value={party} onChange={(e) => setParty(e.target.value)} placeholder="Party IDs" /></Field><Field label="Related risk IDs"><input className={inputClass} value={risk} onChange={(e) => setRisk(e.target.value)} /></Field><Field label="Related opportunity IDs"><input className={inputClass} value={opportunity} onChange={(e) => setOpportunity(e.target.value)} /></Field><Field label="Related control IDs"><input className={inputClass} value={control} onChange={(e) => setControl(e.target.value)} /></Field><Field label="Related objective IDs"><input className={inputClass} value={objective} onChange={(e) => setObjective(e.target.value)} /></Field></div><div className="flex justify-end gap-2"><GhostButton onClick={onCancel}>Cancel</GhostButton><PrimaryButton type="submit" color="blue">Save Issue</PrimaryButton></div></form>;
}

function ResultForm({ objective, onSave, onCancel }: { objective: Objective; onSave: (body: object) => void; onCancel: () => void }) {
  const [form, setForm] = useState({ period: "2026-09", actual_value: objective.current_value?.toString() || "", status: objective.status || "on_track", comments: "", evidence: "" });
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));
  return <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); onSave({ ...form, actual_value: Number(form.actual_value) }); }}><p className="text-sm text-slate-500">Record a new result for {objective.objective_code || objective.title}. Existing results are never overwritten.</p><Field label="Period"><input type="month" required className={inputClass} value={form.period} onChange={(e) => update("period", e.target.value)} /></Field><Field label={`Actual result${objective.unit ? ` (${objective.unit})` : ""}`}><input type="number" step="any" required className={inputClass} value={form.actual_value} onChange={(e) => update("actual_value", e.target.value)} /></Field><Field label="Target status"><select className={inputClass} value={form.status} onChange={(e) => update("status", e.target.value)}>{["on_track", "at_risk", "off_track", "achieved"].map((value) => <option key={value}>{value.replaceAll("_", " ")}</option>)}</select></Field><Field label="Comments"><textarea className={inputClass} rows={2} value={form.comments} onChange={(e) => update("comments", e.target.value)} /></Field><Field label="Evidence"><input className={inputClass} value={form.evidence} onChange={(e) => update("evidence", e.target.value)} /></Field><div className="flex justify-end gap-2"><GhostButton onClick={onCancel}>Cancel</GhostButton><PrimaryButton type="submit" color="blue">Save Result</PrimaryButton></div></form>;
}

function AuditStep({ label, complete }: { label: string; complete: boolean }) {
  return (
    <div className={`rounded-lg border px-3 py-2 ${complete ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>
      <span className="mr-1 font-bold">{complete ? "✓" : "!"}</span>{label}
    </div>
  );
}

function PolicyForm({ initial, onSave, onCancel }: { initial: Policy | null; onSave: (body: object) => void; onCancel: () => void }) {
  const t = useSystemTerms();
  const [form, setForm] = useState({
    title: initial?.title || t.defaultPolicyTitle, policy_number: initial?.policy_number || "", version: initial?.version || "1.0",
    effective_date: initial?.effective_date || "", review_date: initial?.review_date || "", owner: initial?.owner || "",
    approver: initial?.approver || "", approval_date: initial?.approval_date || "", status: initial?.status || "draft",
    body: initial?.body || "", attached_document: initial?.attached_document || "", communicated_date: initial?.communicated_date || "",
  });
  const [audiences, setAudiences] = useState(initial?.communicated_to || []);
  const [methods, setMethods] = useState(initial?.communication_methods || []);
  const [objectives, setObjectives] = useState((initial?.related_objectives || []).join(", "));
  const [risks, setRisks] = useState((initial?.related_risks || []).join(", "));
  const [controls, setControls] = useState((initial?.related_controls || []).join(", "));
  const traceability = useTraceability(initial);
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const toggle = (items: string[], setItems: (items: string[]) => void, item: string) => setItems(items.includes(item) ? items.filter((value) => value !== item) : [...items, item]);
  const list = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);

  return (
    <form className="max-h-[75vh] space-y-4 overflow-y-auto pr-1" onSubmit={(event) => {
      event.preventDefault();
      onSave({ ...form, effective_date: form.effective_date || null, review_date: form.review_date || null, approval_date: form.approval_date || null, communicated_date: form.communicated_date || null, communicated_to: audiences, communication_methods: methods, related_objectives: list(objectives), related_risks: list(risks), related_controls: list(controls) });
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Policy name"><input required className={inputClass} value={form.title} onChange={(e) => update("title", e.target.value)} /></Field>
        <Field label="Policy number"><input className={inputClass} value={form.policy_number} onChange={(e) => update("policy_number", e.target.value)} placeholder="ABP-001" /></Field>
        <Field label="Version"><input className={inputClass} value={form.version} onChange={(e) => update("version", e.target.value)} /></Field>
        <Field label="Status"><select className={inputClass} value={form.status} onChange={(e) => update("status", e.target.value)}>{["draft", "pending_approval", "active", "superseded"].map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</select></Field>
        <Field label="Effective date"><input type="date" className={inputClass} value={form.effective_date} onChange={(e) => update("effective_date", e.target.value)} /></Field>
        <Field label="Review date"><input type="date" className={inputClass} value={form.review_date} onChange={(e) => update("review_date", e.target.value)} /></Field>
        <Field label="Policy owner"><input className={inputClass} value={form.owner} onChange={(e) => update("owner", e.target.value)} placeholder="Compliance Officer" /></Field>
        <Field label="Approver"><input className={inputClass} value={form.approver} onChange={(e) => update("approver", e.target.value)} /></Field>
        <Field label="Approval date"><input type="date" className={inputClass} value={form.approval_date} onChange={(e) => update("approval_date", e.target.value)} /></Field>
        <Field label="Attached document"><input className={inputClass} value={form.attached_document} onChange={(e) => update("attached_document", e.target.value)} placeholder="File name or document number" /></Field>
      </div>
      <Field label="Policy content"><textarea required rows={5} className={inputClass} value={form.body} onChange={(e) => update("body", e.target.value)} /></Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Related objectives"><input className={inputClass} value={objectives} onChange={(e) => setObjectives(e.target.value)} placeholder="OBJ-001, OBJ-002" /></Field>
        <Field label="Related risks"><input className={inputClass} value={risks} onChange={(e) => setRisks(e.target.value)} placeholder="RISK-001" /></Field>
        <Field label="Related controls"><input className={inputClass} value={controls} onChange={(e) => setControls(e.target.value)} placeholder="CTRL-001" /></Field>
      </div>
      <div className="rounded-xl border border-slate-200 p-3">
        <div className="mb-2 text-sm font-semibold text-slate-800">Policy communicated to</div>
        <div className="grid gap-2 sm:grid-cols-2">{AUDIENCES.map((item) => <label key={item} className="text-sm text-slate-600"><input type="checkbox" className="mr-2" checked={audiences.includes(item)} onChange={() => toggle(audiences, setAudiences, item)} />{item}</label>)}</div>
        <div className="mb-2 mt-4 text-sm font-semibold text-slate-800">Communication method</div>
        <div className="grid gap-2 sm:grid-cols-2">{METHODS.map((item) => <label key={item} className="text-sm text-slate-600"><input type="checkbox" className="mr-2" checked={methods.includes(item)} onChange={() => toggle(methods, setMethods, item)} />{item}</label>)}</div>
        <div className="mt-3 max-w-xs"><Field label="Date communicated"><input type="date" className={inputClass} value={form.communicated_date} onChange={(e) => update("communicated_date", e.target.value)} /></Field></div>
      </div>
      <div className="flex justify-end gap-2"><GhostButton onClick={onCancel}>Cancel</GhostButton><PrimaryButton type="submit" color="blue">Save Policy</PrimaryButton></div>
    </form>
  );
}

function SimpleList({
  items,
  empty,
  onAdd,
  addLabel,
}: {
  items: { id: string; title: string; meta: string }[];
  empty: string;
  onAdd: () => void;
  addLabel: string;
}) {
  return (
    <>
      <div className="mb-3">
        <PrimaryButton color="blue" onClick={onAdd}>
          {addLabel}
        </PrimaryButton>
      </div>
      {items.length === 0 ? (
        <EmptyState label={empty} />
      ) : (
        <ul className="space-y-2">
          {items.map((i) => (
            <li key={i.id} className="rounded-xl border bg-white p-4">
              <div className="font-medium">{i.title}</div>
              <div className="text-sm text-slate-500">{i.meta}</div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function QuickForm({
  tab,
  onSave,
  onCancel,
}: {
  tab: Tab;
  onSave: (path: string, body: object) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [extra, setExtra] = useState("");
  const path =
    tab === "policies"
      ? "/v1/policies"
      : tab === "objectives"
        ? "/v1/objectives"
        : tab === "parties"
          ? "/v1/parties"
          : tab === "risks"
            ? "/v1/risks"
            : "/v1/opportunities";
  const body = () => {
    if (tab === "policies") return { title, body: extra, clause_code: "5.2" };
    if (tab === "objectives") return { title, target: extra };
    if (tab === "parties") return { name: title, needs: extra };
    if (tab === "risks") return { title, treatment: extra, clause_code: "4.5" };
    return { title, action: extra };
  };
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(path, body());
      }}
    >
      <Field label="Title / name">
        <input required className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Details">
        <textarea className={inputClass} rows={3} value={extra} onChange={(e) => setExtra(e.target.value)} />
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
