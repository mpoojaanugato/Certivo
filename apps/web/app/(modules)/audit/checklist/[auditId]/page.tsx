"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";

const CLAUSES = [
  { code: "4", title: "Context" },
  { code: "5", title: "Leadership" },
  { code: "6", title: "Planning" },
  { code: "7", title: "Support" },
  { code: "8", title: "Operation" },
  { code: "9", title: "Performance Evaluation" },
  { code: "10", title: "Improvement" },
] as const;

const FILTERS = ["all", "not assessed", "conforming", "nonconforming", "observation", "ofi", "n/a"] as const;

type AuditPlan = {
  id: string;
  audit_number: string;
  organization: string;
  standard: string;
  start_date: string | null;
  end_date: string | null;
  lead_auditor: string;
  status: string;
};

type EvidenceItem = {
  id: string;
  title: string;
};

type Requirement = {
  id: string;
  clauseCode: string;
  title: string;
  requirement: string;
  questions: string[];
  assessment: "not assessed" | "conforming" | "nonconforming" | "observation" | "ofi" | "n/a";
  notes: string;
  summary: string;
  evidence: EvidenceItem[];
  process: string;
  assessmentId?: string;
};

type BackendRequirement = {
  id: string;
  code: string;
  title: string;
  clause_code?: string | null;
  description?: string | null;
  owner?: string | null;
  status?: string | null;
  process_id?: string;
};

type BackendAssessment = {
  id: string;
  requirement_id: string;
  result: "not assessed" | "conforming" | "nonconforming" | "observation" | "ofi" | "n/a" | "not_started";
  notes?: string | null;
  score?: number | null;
  assessor?: string | null;
};

type BackendEvidence = {
  id: string;
  assessment_id: string;
  title: string;
};

const genericQuestions = [
  "Is the control implemented and operating?",
  "Is evidence current and available?",
  "Are deviations or exceptions tracked?",
  "Is the requirement reviewed at planned intervals?",
];

const makeQuestions = (clauseCode: string) => {
  const prefix = clauseCode.split(".")[0];
  if (prefix === "8") {
    return [
      "Is the control documented and assigned?",
      "Are process owners accountable for performance?",
      "Is evidence available to support operation?",
      "Are exceptions and review actions recorded?",
    ];
  }
  if (prefix === "9") {
    return [
      "Is the audit activity planned and approved?",
      "Are findings communicated and tracked?",
      "Is the process monitored for effectiveness?",
      "Are corrective actions verified timely?",
    ];
  }
  return genericQuestions;
};

const mapAssessmentResult = (value?: string | null): Requirement["assessment"] => {
  switch (value) {
    case "conforming":
    case "nonconforming":
    case "observation":
    case "ofi":
    case "n/a":
      return value;
    case "not assessed":
    case "not_started":
      return "not assessed";
    default:
      return "not assessed";
  }
};

const defaultRequirements: Requirement[] = [
  {
    id: "req-8-2",
    clauseCode: "8.2",
    title: "Due Diligence",
    requirement: "The organization shall establish, apply and maintain a risk-based due diligence process for business associates and third parties, including ongoing review where relevant.",
    questions: [
      "Is due diligence established?",
      "Is it risk based?",
      "Is it documented?",
      "Is it periodically reviewed?",
    ],
    assessment: "conforming",
    notes: "Procedures are in place and reviewed annually for new and existing suppliers.",
    summary: "Due diligence is documented and aligned to procurement and third-party management controls.",
    evidence: [
      { id: "EV-001", title: "Supplier Due Diligence Procedure" },
      { id: "EV-002", title: "Supplier ABC Assessment" },
    ],
    process: "Third Party Management",
  },
  {
    id: "req-8-3",
    clauseCode: "8.3",
    title: "Financial Controls",
    requirement: "Financial controls shall be designed to prevent, detect and mitigate bribery risks associated with payments, expenses and cash management.",
    questions: [
      "Are financial controls documented?",
      "Are expense approvals independent?",
      "Are unusual transactions reviewed?",
    ],
    assessment: "observation",
    notes: "Transactions are reviewed, but the escalation threshold for unusual payments could be tightened.",
    summary: "Control framework exists; review thresholds need clearer governance.",
    evidence: [{ id: "EV-003", title: "Expense approval checklist" }],
    process: "Finance",
  },
  {
    id: "req-8-4",
    clauseCode: "8.4",
    title: "Non-financial Controls",
    requirement: "The organization shall implement controls that address bribery risks associated with non-financial processes such as procurement, sales and human resources.",
    questions: [
      "Is procurement approval controlled?",
      "Are sales incentives monitored?",
      "Is onboarding and HR screening performed?",
    ],
    assessment: "not assessed",
    notes: "",
    summary: "",
    evidence: [],
    process: "Procurement",
  },
  {
    id: "req-9-2",
    clauseCode: "9.2",
    title: "Internal Audit",
    requirement: "The organization shall conduct internal audits at planned intervals to assess conformity and effectiveness of the ABMS.",
    questions: [
      "Is the audit program established?",
      "Are risks considered in planning?",
      "Are internal audit results communicated?",
    ],
    assessment: "nonconforming",
    notes: "Audit coverage is incomplete for some operational areas and the reporting cadence is inconsistent.",
    summary: "The internal audit plan exists but coverage and closure discipline need improvement.",
    evidence: [{ id: "EV-004", title: "2026 audit plan" }],
    process: "Internal Audit",
  },
];

const mockAudit: AuditPlan = {
  id: "AUD-2026-001",
  audit_number: "AUD-2026-001",
  organization: "ABC Manufacturing Pvt Ltd",
  standard: "ISO 37001:2025",
  start_date: "2026-09-15",
  end_date: "2026-09-17",
  lead_auditor: "John Smith",
  status: "In Progress",
};

export default function AuditChecklistPage() {
  const params = useParams<{ auditId?: string }>();
  const auditId = params?.auditId || "AUD-2026-001";
  const [audit, setAudit] = useState<AuditPlan>(mockAudit);
  const [requirements, setRequirements] = useState<Requirement[]>(defaultRequirements);
  const [selectedClause, setSelectedClause] = useState("8");
  const [selectedRequirementId, setSelectedRequirementId] = useState(defaultRequirements[0].id);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [findingOpen, setFindingOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [draftEvidence, setDraftEvidence] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const loadRequirements = async () => {
    try {
      const rows = await api<BackendRequirement[]>(`/v1/audit-planning/${auditId}/requirements`);
      const mapped: Requirement[] = rows.map((row): Requirement => ({
        id: row.id,
        clauseCode: row.clause_code || "8.2",
        title: row.title,
        requirement: row.description || row.title,
        questions: makeQuestions(row.clause_code || "8.2"),
        assessment: "not assessed",
        notes: "",
        summary: "",
        evidence: [],
        process: "Audit Process",
      }));

      const hydrated: Requirement[] = await Promise.all(
        mapped.map(async (item) => {
          try {
            const assessment = await api<BackendAssessment>(`/v1/audit-requirements/${item.id}/assessment`);
            const evidenceRows = await api<BackendEvidence[]>(`/v1/audit-assessments/${assessment.id}/evidence`);
            return {
              ...item,
              assessment: mapAssessmentResult(assessment.result),
              notes: assessment.notes || "",
              summary: assessment.notes || "",
              assessmentId: assessment.id,
              evidence: evidenceRows.map((entry) => ({ id: entry.id, title: entry.title })),
            } as Requirement;
          } catch {
            return item;
          }
        }),
      );

      setRequirements(hydrated.length ? hydrated : defaultRequirements);
      if (hydrated.length) {
        setSelectedRequirementId(hydrated[0].id);
      }
    } catch {
      setRequirements(defaultRequirements);
    } finally {
      setIsLoading(false);
    }
  };

  const generateFromStandard = async () => {
    setGenerating(true);
    try {
      const std = audit.standard || "ISO 37001:2025";
      const clauses = await api<{ code: string; title: string }[]>(`/clauses?standard=${encodeURIComponent(std)}`);
      const subClauses = clauses.filter((c) => c.code.includes("."));
      for (const clause of subClauses) {
        await api(`/v1/audit-planning/${auditId}/requirements`, {
          method: "POST",
          body: JSON.stringify({
            code: clause.code,
            title: clause.title,
            clause_code: clause.code,
            description: clause.title,
            status: "planned",
          }),
        });
      }
      await loadRequirements();
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    let active = true;
    api<AuditPlan[]>("/v1/audit-planning")
      .then((rows) => {
        if (!active) return;
        const match = rows.find((row) => row.id === auditId || row.audit_number === auditId);
        if (match) {
          setAudit(match);
        }
      })
      .catch(() => undefined);

    void loadRequirements();

    return () => {
      active = false;
    };
  }, [auditId]);

  const filteredRequirements = useMemo(() => {
    return requirements.filter((item) => {
      if (filter === "all") return true;
      return item.assessment === filter;
    });
  }, [requirements, filter]);

  const clauseRequirements = useMemo(() => {
    return filteredRequirements.filter((item) => item.clauseCode.startsWith(selectedClause));
  }, [filteredRequirements, selectedClause]);

  const selectedRequirement = useMemo(() => {
    return clauseRequirements.find((item) => item.id === selectedRequirementId) || clauseRequirements[0] || filteredRequirements[0] || requirements[0];
  }, [clauseRequirements, filteredRequirements, requirements, selectedRequirementId]);

  useEffect(() => {
    if (selectedRequirement && selectedRequirement.id !== selectedRequirementId) {
      setSelectedRequirementId(selectedRequirement.id);
    }
  }, [selectedRequirement, selectedRequirementId]);

  const progress = useMemo(() => {
    const total = requirements.length;
    const assessed = requirements.filter((item) => item.assessment !== "not assessed").length;
    const conforming = requirements.filter((item) => item.assessment === "conforming").length;
    const nonconforming = requirements.filter((item) => item.assessment === "nonconforming").length;
    const observations = requirements.filter((item) => item.assessment === "observation").length;
    return {
      total,
      percent: total ? Math.round((assessed / total) * 100) : 0,
      assessed,
      conforming,
      nonconforming,
      observations,
    };
  }, [requirements]);

  const persistAssessment = async (id: string, assessment: Requirement["assessment"], notesOverride?: string, summaryOverride?: string) => {
    const current = requirements.find((item) => item.id === id);
    if (!current) return;

    const payload = {
      result: assessment,
      notes: notesOverride ?? current.notes,
      assessor: "Auditor",
      assessed_on: new Date().toISOString().slice(0, 10),
    };

    try {
      const assessmentResult = await api<BackendAssessment>(`/v1/audit-requirements/${id}/assessment`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setRequirements((currentRows) =>
        currentRows.map((item) =>
          item.id === id
            ? {
                ...item,
                assessment,
                notes: notesOverride ?? item.notes,
                summary: summaryOverride ?? item.summary,
                assessmentId: assessmentResult.id || item.assessmentId,
              }
            : item,
        ),
      );
    } catch {
      setRequirements((currentRows) =>
        currentRows.map((item) =>
          item.id === id
            ? {
                ...item,
                assessment,
                notes: notesOverride ?? item.notes,
                summary: summaryOverride ?? item.summary,
              }
            : item,
        ),
      );
    }
  };

  const setRequirementStatus = (id: string, assessment: Requirement["assessment"]) => {
    setRequirements((current) =>
      current.map((item) => (item.id === id ? { ...item, assessment } : item)),
    );
    void persistAssessment(id, assessment);
  };

  const addEvidence = async () => {
    if (!draftEvidence.trim() || !selectedRequirement) return;
    const assessmentId = selectedRequirement.assessmentId || "";
    if (assessmentId) {
      try {
        const evidence = await api<BackendEvidence>(`/v1/audit-assessments/${assessmentId}/evidence`, {
          method: "POST",
          body: JSON.stringify({ title: draftEvidence.trim(), evidence_type: "document", summary: "" }),
        });
        setRequirements((current) =>
          current.map((item) =>
            item.id === selectedRequirement.id
              ? { ...item, evidence: [...item.evidence, { id: evidence.id, title: evidence.title }] }
              : item,
          ),
        );
      } catch {
        const fallbackId = `EV-${String(requirements.flatMap((r) => r.evidence).length + 1).padStart(3, "0")}`;
        setRequirements((current) =>
          current.map((item) =>
            item.id === selectedRequirement.id
              ? { ...item, evidence: [...item.evidence, { id: fallbackId, title: draftEvidence.trim() }] }
              : item,
          ),
        );
      }
    } else {
      const fallbackId = `EV-${String(requirements.flatMap((r) => r.evidence).length + 1).padStart(3, "0")}`;
      setRequirements((current) =>
        current.map((item) =>
          item.id === selectedRequirement.id
            ? { ...item, evidence: [...item.evidence, { id: fallbackId, title: draftEvidence.trim() }] }
            : item,
        ),
      );
    }
    setDraftEvidence("");
    setEvidenceOpen(false);
  };

  const saveAssessment = async () => {
    if (!selectedRequirement) return;
    await persistAssessment(selectedRequirement.id, selectedRequirement.assessment, selectedRequirement.notes, selectedRequirement.summary);
  };

  const createFinding = async () => {
    if (!selectedRequirement) return;
    try {
      await api<unknown>("/v1/audit-findings", {
        method: "POST",
        body: JSON.stringify({
          requirement_id: selectedRequirement.id,
          title: `${selectedRequirement.clauseCode} ${selectedRequirement.title} finding`,
          description: selectedRequirement.notes || selectedRequirement.summary || "Finding reported during audit review.",
          severity: "medium",
          status: "open",
          reported_by: "Audit Team",
        }),
      });
      setFindingOpen(false);
    } catch {
      setFindingOpen(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={audit.organization}
        subtitle={`${audit.standard} • ${audit.audit_number}`}
        actions={
          <GhostButton onClick={generateFromStandard}>
            {generating ? "Generating…" : `⚡ Generate from ${audit.standard?.split(":")[0] || "standard"}`}
          </GhostButton>
        }
      />

      {isLoading && (
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500 shadow-sm">
          Loading checklist requirements…
        </div>
      )}

      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Audit Progress</div>
          </div>
          <div className="text-lg font-bold text-slate-900">{progress.percent}%</div>
        </div>
        <div className="mb-3 h-3 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-[linear-gradient(135deg,#2f6fed_0%,#53d4ff_100%)]" style={{ width: `${progress.percent}%` }} />
        </div>
        <div className="grid gap-3 sm:grid-cols-5 text-sm text-slate-600">
          <div><strong className="text-slate-900">{progress.total}</strong> Requirements</div>
          <div><strong className="text-slate-900">{progress.assessed}</strong> Assessed</div>
          <div><strong className="text-slate-900">{progress.conforming}</strong> Conforming</div>
          <div><strong className="text-slate-900">{progress.nonconforming}</strong> NC</div>
          <div><strong className="text-slate-900">{progress.observations}</strong> Observation</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">{audit.standard?.split(":")[0] || "Standard"}</div>
          <div className="space-y-2">
            {CLAUSES.map((clause) => (
              <div key={clause.code} className="rounded-xl border border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setSelectedClause(clause.code)}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm font-medium ${selectedClause === clause.code ? "bg-blue-50 text-blue-700" : "text-slate-700"}`}
                >
                  <span>{clause.code} {clause.title}</span>
                  <span>{selectedClause === clause.code ? "−" : "+"}</span>
                </button>
                {selectedClause === clause.code && (
                  <div className="border-t border-slate-200 px-2 py-2">
                    {requirements
                      .filter((item) => item.clauseCode.startsWith(clause.code))
                      .map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedRequirementId(item.id)}
                          className={`mb-1 block w-full rounded-lg px-2 py-1.5 text-left text-xs ${selectedRequirement?.id === item.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
                        >
                          {item.clauseCode} {item.title}
                        </button>
                      ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </aside>

        <main className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Requirement</div>
              <div className="text-xl font-bold text-slate-900">{selectedRequirement?.clauseCode} {selectedRequirement?.title}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              {FILTERS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${filter === item ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600"}`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {selectedRequirement && (
            <>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">Requirement</div>
                <p className="text-sm leading-7 text-slate-700">{selectedRequirement.requirement}</p>
              </div>

              <div className="mt-6">
                <div className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">Audit Questions</div>
                <div className="space-y-2">
                  {selectedRequirement.questions.map((question) => (
                    <label key={question} className="flex items-center gap-2 text-sm text-slate-700">
                      <input type="checkbox" className="h-4 w-4 rounded border-slate-300" />
                      <span>{question}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">Assessment</div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {(["conforming", "nonconforming", "observation", "ofi", "n/a"] as const).map((option) => (
                    <label key={option} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700">
                      <input
                        type="radio"
                        name={`assessment-${selectedRequirement.id}`}
                        checked={selectedRequirement.assessment === option}
                        onChange={() => setRequirementStatus(selectedRequirement.id, option)}
                      />
                      <span className="capitalize">{option}</span>
                    </label>
                  ))}
                </div>

                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <Field label="Auditor Notes">
                    <textarea
                      rows={4}
                      className={inputClass}
                      value={selectedRequirement.notes}
                      onChange={(e) => setRequirements((current) => current.map((item) => item.id === selectedRequirement.id ? { ...item, notes: e.target.value } : item))}
                    />
                  </Field>
                  <Field label="Summary">
                    <textarea
                      rows={4}
                      className={inputClass}
                      value={selectedRequirement.summary}
                      onChange={(e) => setRequirements((current) => current.map((item) => item.id === selectedRequirement.id ? { ...item, summary: e.target.value } : item))}
                    />
                  </Field>
                </div>
              </div>

              <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">Evidence</div>
                  <button type="button" onClick={() => setEvidenceOpen(true)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                    + Add Evidence
                  </button>
                </div>
                <div className="space-y-2">
                  {selectedRequirement.evidence.length === 0 ? (
                    <div className="text-sm text-slate-500">No evidence linked yet.</div>
                  ) : (
                    selectedRequirement.evidence.map((item) => (
                      <div key={item.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                        <div className="font-semibold text-slate-900">{item.id}</div>
                        <div>{item.title}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <GhostButton onClick={() => setFindingOpen(true)}>Create Finding</GhostButton>
                <PrimaryButton color="blue" onClick={saveAssessment}>Save Assessment</PrimaryButton>
              </div>
            </>
          )}
        </main>
      </div>

      <Modal open={findingOpen} title="Create Finding" onClose={() => setFindingOpen(false)}>
        <div className="space-y-4">
          <Field label="Audit">
            <input className={inputClass} value={audit.audit_number} readOnly />
          </Field>
          <Field label="Requirement">
            <input className={inputClass} value={selectedRequirement?.clauseCode || ""} readOnly />
          </Field>
          <Field label="Process">
            <input className={inputClass} value={selectedRequirement?.process || ""} readOnly />
          </Field>
          <div className="flex justify-end gap-3">
            <GhostButton onClick={() => setFindingOpen(false)}>Cancel</GhostButton>
            <PrimaryButton color="blue" onClick={createFinding}>Create</PrimaryButton>
          </div>
        </div>
      </Modal>

      <Modal open={evidenceOpen} title="Add Evidence" onClose={() => setEvidenceOpen(false)}>
        <div className="space-y-4">
          <Field label="Evidence Title">
            <input className={inputClass} value={draftEvidence} onChange={(e) => setDraftEvidence(e.target.value)} placeholder="Supplier ABC Assessment" />
          </Field>
          <div className="flex justify-end gap-3">
            <GhostButton onClick={() => setEvidenceOpen(false)}>Cancel</GhostButton>
            <PrimaryButton color="blue" onClick={addEvidence}>Add</PrimaryButton>
          </div>
        </div>
      </Modal>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-slate-500">Checklist Filters</div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${filter === item ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600"}`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 text-sm text-slate-500">
        <Link href="/audit/planning" className="font-medium text-blue-700 underline-offset-2 hover:underline">← Back to Audit Planning</Link>
      </div>
    </div>
  );
}
