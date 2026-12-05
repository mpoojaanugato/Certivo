/**
 * Single source of truth for ABMS modules and ISO 37001:2025 clause mapping.
 * Add a module here, then add a Next.js page and a FastAPI router with the same id.
 */
export type ModuleId =
  | "dashboard"
  | "document-control"
  | "ncr"
  | "policy"
  | "calibration"
  | "suppliers"
  | "hr"
  | "customer-satisfaction"
  | "audit"
  | "management-review"
  | "process-control";

export type ModuleDef = {
  id: ModuleId;
  label: string;
  href: string;
  group: "general" | "qms";
  clauses: string[];
  description: string;
};

export const MODULES: ModuleDef[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    group: "general",
    clauses: ["4", "9.1"],
    description: "ABMS health, clause coverage, open actions",
  },
  {
    id: "document-control",
    label: "Document Control",
    href: "/document-control",
    group: "qms",
    clauses: ["7.5", "7.5.1", "7.5.2", "7.5.3"],
    description: "Controlled procedures and documents with revision tracking",
  },
  {
    id: "ncr",
    label: "NCR Management",
    href: "/ncr",
    group: "qms",
    clauses: ["10.2", "8.9", "8.10"],
    description: "Nonconformities, concerns, investigations, corrective action",
  },
  {
    id: "policy",
    label: "Policy, Objectives & COTO",
    href: "/policy",
    group: "qms",
    clauses: ["4.1", "4.2", "4.3", "4.5", "5.2", "6.2"],
    description: "Policy, objectives, interested parties, bribery risks and opportunities",
  },
  {
    id: "calibration",
    label: "Calibration Control",
    href: "/calibration",
    group: "qms",
    clauses: ["7.1"],
    description: "Extensible instrument register (optional for ABMS)",
  },
  {
    id: "suppliers",
    label: "Supplier Management",
    href: "/suppliers",
    group: "qms",
    clauses: ["8.2", "8.5", "8.6"],
    description: "Business associates, due diligence, anti-bribery commitments",
  },
  {
    id: "hr",
    label: "HR Management",
    href: "/hr",
    group: "qms",
    clauses: ["7.2", "7.2.2", "7.3"],
    description: "Competence, employment controls, awareness and training",
  },
  {
    id: "customer-satisfaction",
    label: "Customer Satisfaction",
    href: "/customer-satisfaction",
    group: "qms",
    clauses: ["9.1"],
    description: "Stakeholder feedback register (extensible)",
  },
  {
    id: "audit",
    label: "Audit Management",
    href: "/audit",
    group: "qms",
    clauses: ["9.2"],
    description: "Internal audit programme, matrix, and reports",
  },
  {
    id: "management-review",
    label: "Management Review",
    href: "/management-review",
    group: "qms",
    clauses: ["9.3", "5.1"],
    description: "Governing body / top management reviews and actions",
  },
  {
    id: "process-control",
    label: "Process Control",
    href: "/process-control",
    group: "qms",
    clauses: ["4.4", "8.1", "8.3", "8.4", "8.7"],
    description: "Operational ABMS processes and controls",
  },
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
