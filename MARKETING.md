# Certivo — Marketing Material

## What it is

**Certivo** is a multi-tenant SaaS platform for implementing and certifying
management systems — starting with **ISO 37001:2025 Anti-Bribery**, expanding to
**ISO 9001:2026** and **ISO 14001:2026** in Phase 2, and growing to cover all
your audit needs. — the international
standard for preventing bribery. It takes an organization from "we need a policy"
to audit-ready evidence in one system.

Live demo: https://certivo-xvxk.vercel.app

## Elevator pitch

> ISO certification typically costs companies months of consultant time and
> scattered spreadsheets. Certivo puts the entire management system in one
> place — policies, risk assessments, due diligence, training, incident
> investigation, internal audit, and an AI knowledge base that answers "what does
> clause 8.7 actually require?" in seconds.

## Who it's for

- Companies pursuing or maintaining **ISO 37001 certification**
- Organizations in **high-bribery-risk industries**: construction, logistics,
  government contracting, pharmaceuticals, extractives, finance
- **Consultants and certification bodies** managing multiple client ABMS
  deployments (multi-tenant by design)
- Any company that needs to **prove** anti-bribery controls to customers,
  partners, and regulators — increasingly a tender requirement

## Key features to sell

### 1. Complete ISO 37001 module coverage (~30 modules, 7 sections)
Policies & objectives, interested parties, risk & opportunity management, ABMS
controls (gifts, donations, business associates, financial/non-financial
controls), people & culture (competence, training, awareness), reporting &
investigation (allegations, cases), monitoring (KPIs, compliance), management
review, and a full **internal audit suite** (planning → checklist → evidence →
findings → corrective actions → report with DOCX export).

> *Sell point:* "Every clause of the standard has a home in the system. Nothing
> lives in email or someone's desktop."

### 2. AI-powered knowledge base (the differentiator)
- **Ask the standard** — natural-language Q&A grounded in the actual ISO 37001
  text with clause citations
- **Clause validation** — paste your procedure details, get an automated
  completeness check against the standard's requirements
- **Semantic search** — find relevant clauses instantly (pgvector embeddings)

> *Sell point:* "Your team stops guessing what the standard means. The AI cites
> the exact clause — no consultant required for every question."

### 3. Document control & auto-generated policies
Controlled document register with numbering, revisions, and clause traceability.
**Auto-generate** policy documents from the standard's requirements.

### 4. Supplier & third-party risk
Supplier due diligence workflows aligned to the standard's business-associate
requirements — critical for organizations whose bribery risk comes through
partners.

### 5. Audit trail to certification
End-to-end evidence chain: audit planning, workpapers, findings, corrective
actions, and a printable/DOCX audit report — the artifacts certification bodies
actually ask for.

### 6. Multi-tenant SaaS
Organizations, roles (owner/admin/member), per-tenant data isolation, hosted on
Vercel + Supabase — zero infrastructure for the customer.

## Suggested screenshots

Capture these from the live app (log in, select an org, browse):

| # | Screen | Route | Why it sells |
|---|--------|-------|--------------|
| 1 | Dashboard | `/dashboard` | First impression — compliance overview at a glance |
| 2 | Sidebar/module map | any page | Shows the "entire standard in one system" story |
| 3 | Knowledge base search | `/knowledge-base` | AI Q&A with clause citations — the wow feature |
| 4 | Clause validation | `/knowledge-base` (validate tab) | Paste text → compliance verdict |
| 5 | Policies list + auto-generate | `/policy` | "Generate policies from the standard" button |
| 6 | Document control | `/document-control` | Controlled register, revisions, clause links |
| 7 | Audit planning/checklist | `/audit/planning`, `/audit/checklist` | Full audit workflow depth |
| 8 | Audit report | `/audit/report/[id]` | Readiness score + DOCX export — certification-ready output |
| 9 | Suppliers | `/suppliers` | Third-party due diligence |
| 10 | Login/org switcher | `/login` | Clean SaaS feel, multi-org support |

**Tips for good captures:** use a populated org (run auto-generate policies +
ingest the knowledge base first), hide the "Trial" badge area if needed, capture
at 1440px+ width, and annotate the knowledge-base citation with a red arrow or
circle in your design tool.

## Objection handlers

- **"We already have a consultant."** → The consultant builds it once; Certivo keeps
  it alive. Audits, new regulations, and staff turnover don't erode the system.
- **"Spreadsheets work fine."** → Until an auditor asks for evidence of
  *ongoing* monitoring, training records, and investigation closures — all of
  which are one click here.
- **"AI answers can't be trusted."** → Every answer cites the exact clause and
  page of the standard. It's retrieval, not generation from memory.
- **"We're too small."** → ISO 37001 is increasingly required in enterprise
  tenders regardless of company size — this is how small suppliers comply
  cheaply.

## Pricing angles (suggested framing)

- Per-organization subscription tiers (module depth, seats, AI query volume)
- Implementation package: policy auto-generation + knowledge-base onboarding
- Consultant/channel partner program (multi-tenant fits naturally)
