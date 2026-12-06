# Certivo — ISO 9001:2026 Enhancement Plan

Analysis of `ISO 9001-2026.pdf` (48 pages, scanned — no text layer) against the
current ISO 37001:2025 codebase.

## 1. What ISO 9001:2026 contains

Sixth edition, published 2026-09. Same High-Level Structure (HLS) as
ISO 37001:2025 — clauses 4–10 map almost 1:1 — but Operation (clause 8) is
product/service-centric instead of bribery-centric:

| Clause | ISO 9001:2026 | ISO 37001:2025 equivalent |
|--------|---------------|---------------------------|
| 4 | Context of the organization (4.1–4.4) | same structure |
| 5 | Leadership (5.1.1–5.1.2 **customer focus**, 5.2 quality policy, 5.3) | same structure |
| 6 | Planning — risks **and opportunities** (6.1.1–6.1.3), objectives, changes | same structure |
| 7 | Support — resources (7.1.1–7.1.6 incl. infrastructure, environment, monitoring resources, **org knowledge**), competence, awareness, communication, documented info | nearly identical |
| 8 | **Operation** — operational planning, **customer requirements (8.2.1–8.2.4)**, **design & development (8.3.1–8.3.6)**, **external providers (8.4)**, **production & service provision (8.5.1–8.5.6)**, **release (8.6)**, **nonconforming outputs (8.7)** | due diligence, bribery controls, gifts, etc. |
| 9 | Performance eval — monitoring/analysis (**9.1.2 customer satisfaction**, 9.1.3), internal audit (9.2.1–9.2.2), management review (9.3.1–9.3.3) | KPIs, audits, review |
| 10 | Improvement — continual improvement (10.1), nonconformity & corrective action (10.2) | same |

Plus Annex A (informative) clause clarifications — same role as 37001's annex.

**Key takeaway:** ~60% of the module framework (context, leadership, planning,
support, audit, management review, document control, nonconformity/corrective
action) is reusable. The work is in clause-8 operation modules and QMS-specific
objects (customers, requirements, design, production, release, satisfaction).

## 2. Current multi-standard readiness

**Already ready ✅**
- Knowledge base schema: `knowledge_documents.standard_code`,
  `knowledge_chunks.standard_code/clause_code` — fully parameterized
- Ingest/search/ask/validate all accept `standard_code`
- PDF clause parser is generic (detects HLS clause headings 4–10)
- Audit tables carry a free-text `standard` field; documents/policies carry
  `clause_code` without standard FK

**Hardcoded to ISO 37001 ⚠️**
- `app/seed.py` — `CLAUSES` tree + `SEED_DOCS` (bribery-specific titles)
- `iso_clauses` table has **no `standard_code` column** — one global clause tree
- `apps/web/lib/catalog.ts` — `MODULES` + `ISO_37001_2025_CLAUSES`, single-standard
- Sidebar sections/labels are anti-bribery specific; no standard selector
- Audit report templates hardcoded ("ISO 37001 Internal Audit" etc.) in UI,
  schema default, and DB default
- Branding strings assume ABMS (login subtitle, doc-control labels, policy
  defaults)

**Blocker discovered 🔴**
- `ISO 9001-2026.pdf` is a **scanned PDF with no text layer**. The ingest
  pipeline (pypdf text extraction) will produce zero chunks. Needs an OCR step
  before ingestion (Vision/Tesseract) or a text-layer copy of the standard.

## 3. Enhancement plan

### Phase 0 — Ingest the standard (quick win)
1. OCR `ISO 9001-2026.pdf` → produce a text-layer PDF (or plain text) —
   macOS Vision OCR already proven on this file (48 pages extracted to
   `/tmp/iso9001.txt` during analysis).
2. `POST /knowledge/standards` with `standard_code="ISO 9001:2026"` → chunks,
   embeddings, clause tags — search/ask/validate work immediately with
   `?standard=ISO 9001:2026`. No code changes needed.
3. Add optional OCR fallback inside `knowledge_base.py` for future scans.

### Phase 1 — Standards framework (data model)
1. Alembic migration: `iso_clauses.standard_code` (default `'ISO 37001:2025'`),
   unique `(standard_code, code)`, index.
2. `app/standards.py` (new): registry of supported standards —
   `{code, name, edition, clause_seed, module_pack, status}`.
3. Seed ISO 9001 clause tree (extracted from the PDF TOC — ~60 clauses incl.
   8.2–8.7 sub-clauses) alongside existing 37001 tree.
4. Backend: replace `DEFAULT_STANDARD` constants and `or "ISO 37001:2025"`
   fallbacks with config/default-standard resolution.

### Phase 2 — QMS module pack (the product work)
New/repurposed modules mapped to ISO 9001 clauses, reusing existing machinery:

| ISO 9001 clause | Module | Status |
|---|---|---|
| 4 Context / 5 Leadership / 6 Planning | Context, Interested parties, Risk & opportunity mgmt, Objectives, Policy | Reuse — retitle generically |
| 7 Support | Resources, Competence, Awareness, Communication, Documented info | Reuse — document-control already exists |
| 8.2 Customer requirements | **NEW: Customer requirements & contracts** (determining, review, changes) | Build |
| 8.3 Design & development | **NEW: Design & development** (planning, inputs, controls, outputs, changes) | Build |
| 8.4 External providers | Suppliers module — relabel/extend (type & extent of control, provider info) | Adapt |
| 8.5 Production & service provision | **NEW: Production/service control** (planning, identification/traceability, preservation, post-delivery, change control) | Build |
| 8.6 Release | Fold into production module or small release checklist | Build (small) |
| 8.7 Nonconforming outputs | NCR module — already exists, retitle to nonconformity | Adapt |
| 9.1 Performance eval | KPIs + **NEW: Customer satisfaction** (9.1.2) | Adapt + small build |
| 9.2 Internal audit | Existing audit suite — parameterize templates per standard | Adapt |
| 9.3 Management review | Exists — inputs/outputs per QMS | Adapt |
| 10 Improvement | Continual improvement + corrective action (NCR feeds 10.2) | Adapt |
| Calibration (7.1.5) | **Already exists** as a module — promote into QMS pack | Reuse |

Deliverable: `lib/catalog.ts` becomes `STANDARDS[]` — each standard declares
its sections, modules, clause map, and labels. QMS pack is mostly new CRUD
modules on the existing `crud_factory` pattern (fast to build).

### Phase 3 — UI: standard selection
1. Standard selector in org context (header/org switcher or per-org setting —
   recommend **per-organization default standard** with user override).
2. Sidebar renders the selected standard's section/module catalog; section
   headers become standard-aware ("Quality Management System" vs "Anti-Bribery
   Management System").
3. Routes stay stable (`/policies`, `/suppliers`…); module set swaps by context.
   Optional `/qms/...` namespace only if URL clarity is needed.
4. Knowledge-base page: standard dropdown already works — make selection drive
   the same global context.

### Phase 4 — Audit & document polish
1. Audit template library per standard ("ISO 9001 Internal Audit", "ISO 9001
   Gap Assessment", "ISO 9001 Supplier/External-provider Audit"); move DB
   default out of migration into app config.
2. Audit planning defaults (`standard`, `criteria`, scope text) come from the
   selected standard's profile.
3. Document-control clause field label + reserved-doc list per standard.
4. Policy auto-generation: clause-driven templates per standard (37001 policy
   generator exists; add QMS equivalents — quality policy, customer
   communication procedure, design control procedure…).

### Phase 5 — Multi-standard orgs & branding
1. Org can hold **multiple standards** (a company can be ISO 37001 + 9001
   certified) — scope modules/audit per standard rather than switching
   globally, if customer demand justifies it (Phase 2.5 decision point).
2. Branding: title/login strings from standard profile.
3. Dashboard: per-standard compliance tiles.

## 4. Suggested sequencing

| Sprint | Deliverable | Depends on |
|---|---|---|
| 1 | OCR'd ISO 9001 ingested; ask/search/validate work for 9001 | nothing — do first, zero code |
| 2 | `iso_clauses.standard_code` + ISO 9001 clause seed + standards registry | migration |
| 3 | `STANDARDS[]` catalog refactor + standard selector in UI | sprint 2 |
| 4 | QMS module pack (8.2, 8.3, 8.5/8.6 new modules; adapt 8.4, 8.7, 9.x, 10) | sprint 3 |
| 5 | Audit templates + policy generation per standard | sprint 4 |
| 6 | Multi-standard orgs + dashboard tiles (optional) | demand |

**Risk notes**
- The 9001 PDF is a scan — keep the OCR'd text-layer version in the repo or
  re-ingest source so the knowledge base isn't dependent on a one-off file.
- Clause titles in OCR are noisy; the clause *tree* should come from the
  printed TOC (already extracted cleanly above), not OCR body text.
- ISO 9001:2026 is brand new — expect clause text revisions; keep the
  knowledge document re-ingestible.
