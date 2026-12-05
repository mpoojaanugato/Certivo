/**
 * Single source of truth for ABMS modules and ISO 37001:2025 clause mapping.
 * Add a module here, then add a Next.js page and a FastAPI router with the same id.
 */
export type ModuleId =
  | string;

export type ModuleDef = {
  id: ModuleId;
  label: string;
  href: string;
  section: "ABMS" | "Context, Leadership & Planning" | "ABMS Controls" | "People & Culture" | "Reporting & Investigation" | "Monitoring & Evaluation" | "Audit";
  clauses: string[];
  description: string;
};

export const MODULES: ModuleDef[] = [
  { id: "dashboard", label: "Dashboard", href: "/dashboard", section: "ABMS", clauses: ["4", "9.1"], description: "ABMS health, clause coverage, and open actions" },
  { id: "knowledge-base", label: "Kautilya-Audit AI Agent", href: "/knowledge-base", section: "ABMS", clauses: ["4-10"], description: "Search the ISO standard and validate evidence" },
  { id: "policies", label: "Policy", href: "/policy?tab=policies", section: "Context, Leadership & Planning", clauses: ["5.2"], description: "Anti-bribery policy approval and communication" },
  { id: "objectives", label: "Objectives & Targets", href: "/policy?tab=objectives", section: "Context, Leadership & Planning", clauses: ["6.2"], description: "SMART objectives, KPIs, and result history" },
  { id: "interested-parties", label: "Interested Parties & Issues", href: "/policy?tab=parties", section: "Context, Leadership & Planning", clauses: ["4.1", "4.2"], description: "Stakeholders and internal/external issues" },
  { id: "risk-management", label: "Risk Management", href: "/policy?tab=risks", section: "Context, Leadership & Planning", clauses: ["4.5"], description: "Bribery risk assessment and heat map" },
  { id: "opportunity-management", label: "Opportunity Management", href: "/policy?tab=opportunities", section: "Context, Leadership & Planning", clauses: ["6.1"], description: "ABMS improvement opportunities and actions" },
  { id: "anti-bribery-controls", label: "Anti-Bribery Controls", href: "/process-control", section: "ABMS Controls", clauses: ["8.1"], description: "Operational anti-bribery control framework" },
  { id: "due-diligence", label: "Due Diligence", href: "/suppliers", section: "ABMS Controls", clauses: ["8.2"], description: "Risk-based due diligence" },
  { id: "financial-controls", label: "Financial Controls", href: "/process-control", section: "ABMS Controls", clauses: ["8.3"], description: "Financial anti-bribery controls" },
  { id: "non-financial-controls", label: "Non-Financial Controls", href: "/process-control", section: "ABMS Controls", clauses: ["8.4"], description: "Operational and procurement controls" },
  { id: "gifts-hospitality", label: "Gifts & Hospitality", href: "/process-control", section: "ABMS Controls", clauses: ["8.7"], description: "Gifts, hospitality, and similar benefits" },
  { id: "donations-sponsorships", label: "Donations & Sponsorships", href: "/process-control", section: "ABMS Controls", clauses: ["8.7"], description: "Donation and sponsorship review" },
  { id: "business-associates", label: "Business Associates", href: "/suppliers", section: "ABMS Controls", clauses: ["8.5", "8.6"], description: "Commitments and controlled organizations" },
  { id: "roles-responsibilities", label: "Roles & Responsibilities", href: "/hr", section: "People & Culture", clauses: ["5.3"], description: "ABMS roles, authorities, and ownership" },
  { id: "competence", label: "Competence", href: "/hr", section: "People & Culture", clauses: ["7.2"], description: "Competence requirements and records" },
  { id: "training", label: "Training", href: "/hr", section: "People & Culture", clauses: ["7.3"], description: "Anti-bribery training coverage" },
  { id: "awareness", label: "Awareness", href: "/communication", section: "People & Culture", clauses: ["7.3", "7.4"], description: "Awareness and engagement" },
  { id: "reporting-channels", label: "Reporting Channels", href: "/communication", section: "Reporting & Investigation", clauses: ["8.9"], description: "Speak-up and reporting channels" },
  { id: "allegations", label: "Allegations", href: "/ncr", section: "Reporting & Investigation", clauses: ["8.9", "8.10"], description: "Reported concerns and allegations" },
  { id: "cases", label: "Cases", href: "/ncr", section: "Reporting & Investigation", clauses: ["8.10"], description: "Case register and status" },
  { id: "investigation", label: "Investigation", href: "/ncr", section: "Reporting & Investigation", clauses: ["8.10"], description: "Investigation workflow and evidence" },
  { id: "kpis", label: "KPIs", href: "/policy?tab=objectives", section: "Monitoring & Evaluation", clauses: ["9.1"], description: "Performance indicators and trends" },
  { id: "compliance-monitoring", label: "Compliance Monitoring", href: "/customer-satisfaction", section: "Monitoring & Evaluation", clauses: ["9.1"], description: "Monitoring and evaluation records" },
  { id: "internal-audit", label: "Internal Audit", href: "/audit", section: "Monitoring & Evaluation", clauses: ["9.2"], description: "Internal audit programme and matrix" },
  { id: "management-review", label: "Management Review", href: "/management-review", section: "Monitoring & Evaluation", clauses: ["9.3"], description: "Management review inputs and actions" },
  { id: "audit-planning", label: "Audit Planning", href: "/audit/planning", section: "Audit", clauses: ["9.2"], description: "Plan risk-based audits" },
  { id: "audit-checklist", label: "Audit Checklist", href: "/audit/checklist", section: "Audit", clauses: ["9.2"], description: "Audit questions and coverage" },
  { id: "audit-evidence", label: "Evidence", href: "/audit/evidence", section: "Audit", clauses: ["7.5"], description: "Controlled audit evidence" },
  { id: "audit-findings", label: "Findings", href: "/audit/findings", section: "Audit", clauses: ["10.2"], description: "Audit findings and nonconformities" },
  { id: "corrective-actions", label: "Corrective Actions", href: "/ncr", section: "Audit", clauses: ["10.2"], description: "Corrective action tracking" },
  { id: "audit-report", label: "Audit Report", href: "/audit/report", section: "Audit", clauses: ["9.2"], description: "Audit conclusions and reports" },
];

export const ISO_37001_2025_CLAUSES = [
  { code: "4", title: "Context of the organization" },
  { code: "4.1", title: "Understanding the organization and its context" },
  { code: "4.2", title: "Understanding the needs and expectations of stakeholders" },
  { code: "4.3", title: "Determining the scope of the ABMS" },
  { code: "4.4", title: "Anti-bribery management system" },
  { code: "4.5", title: "Bribery risk assessment" },
  { code: "5", title: "Leadership" },
  { code: "5.1", title: "Leadership and commitment" },
  { code: "5.1.1", title: "Governing body" },
  { code: "5.1.2", title: "Top management" },
  { code: "5.1.3", title: "Anti-bribery culture" },
  { code: "5.2", title: "Anti-bribery policy" },
  { code: "5.3", title: "Roles, responsibilities and authorities" },
  { code: "6", title: "Planning" },
  { code: "6.1", title: "Actions to address risks and opportunities" },
  { code: "6.2", title: "Anti-bribery objectives and planning" },
  { code: "7", title: "Support" },
  { code: "7.1", title: "Resources" },
  { code: "7.2", title: "Competence" },
  { code: "7.2.1", title: "General competence" },
  { code: "7.2.2", title: "Employment process" },
  { code: "7.3", title: "Awareness and training" },
  { code: "7.4", title: "Communication" },
  { code: "7.5", title: "Documented information" },
  { code: "7.5.1", title: "General documented information" },
  { code: "7.5.2", title: "Creating and updating" },
  { code: "7.5.3", title: "Control of documented information" },
  { code: "8", title: "Operation" },
  { code: "8.1", title: "Operational planning and control" },
  { code: "8.2", title: "Due diligence" },
  { code: "8.3", title: "Financial controls" },
  { code: "8.4", title: "Non-financial controls" },
  { code: "8.5", title: "Controlled organizations and business associates" },
  { code: "8.6", title: "Anti-bribery commitments" },
  { code: "8.7", title: "Gifts, hospitality, donations and similar benefits" },
  { code: "8.8", title: "Managing inadequacy of anti-bribery controls" },
  { code: "8.9", title: "Raising concerns" },
  { code: "8.10", title: "Investigating and dealing with bribery" },
  { code: "9", title: "Performance evaluation" },
  { code: "9.1", title: "Monitoring, measurement, analysis and evaluation" },
  { code: "9.2", title: "Internal audit" },
  { code: "9.3", title: "Management review" },
  { code: "10", title: "Improvement" },
  { code: "10.1", title: "Continual improvement" },
  { code: "10.2", title: "Nonconformity and corrective action" },
] as const;
