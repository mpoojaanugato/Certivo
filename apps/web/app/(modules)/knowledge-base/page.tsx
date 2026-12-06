"use client";

import { useEffect, useState } from "react";
import { Field, PageHeader, PrimaryButton, StatusBadge, inputClass } from "@/components/ui";
import {
  askKnowledge,
  listStandards,
  searchKnowledge,
  validateKnowledge,
  type AskResult,
  type SearchResult,
  type Standard,
  type Validation,
} from "@/lib/knowledge";
import { useStandard } from "@/lib/standard";

export default function KnowledgeBasePage() {
  const { standard: globalStandard, setStandard: setGlobalStandard } = useStandard();
  const [query, setQuery] = useState("");
  const [clause, setClause] = useState("");
  const [details, setDetails] = useState("");
  const [standard, setStandardState] = useState("");
  const setStandard = (value: string) => {
    setStandardState(value);
    setGlobalStandard(value || "ISO 37001:2025");
  };
  const [standards, setStandards] = useState<Standard[]>([]);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [validation, setValidation] = useState<Validation | null>(null);
  const [askQuery, setAskQuery] = useState("");
  const [askResult, setAskResult] = useState<AskResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [askBusy, setAskBusy] = useState(false);

  useEffect(() => {
    listStandards().then(setStandards).catch(() => setStandards([]));
    // Seed the picker from the globally selected standard (sidebar selector).
    if (globalStandard !== "ISO 37001:2025") setStandardState(globalStandard);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function search() {
    if (!query.trim()) return;
    setBusy(true);
    setError("");
    try {
      setResults(
        await searchKnowledge(query.trim(), {
          clause: clause.trim() || undefined,
          standard: standard || undefined,
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setBusy(false);
    }
  }

  async function ask() {
    if (!askQuery.trim()) return;
    setAskBusy(true);
    setError("");
    try {
      setAskResult(await askKnowledge({ query: askQuery.trim(), standard: standard || undefined }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ask failed");
    } finally {
      setAskBusy(false);
    }
  }

  async function validate() {
    if (!clause.trim() || !details.trim()) return;
    setBusy(true);
    setError("");
    try {
      setValidation(await validateKnowledge(clause.trim(), details.trim(), standard || undefined));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Validation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Standards Knowledge Base"
        subtitle="Semantic search across ingested management-system standards (ISO 37001, ISO 9001, …). Results cite the source clause and page."
      />
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-soft">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Standard</span>
        <select
          className={`${inputClass} w-auto`}
          value={standard}
          onChange={(e) => setStandard(e.target.value)}
        >
          <option value="">ISO 37001:2025</option>
          {standards
            .filter((s) => s.standard_code !== "ISO 37001:2025")
            .map((s) => (
              <option key={s.id} value={s.standard_code}>
                {s.standard_code} — {s.title} ({s.chunk_count} chunks)
              </option>
            ))}
        </select>
        {standards.length > 0 && (
          <span className="text-xs text-slate-400">
            {standards.map((s) => `${s.standard_code}: ${s.chunk_count} chunks`).join(" · ")}
          </span>
        )}
      </div>
      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <h2 className="text-base font-semibold text-slate-900">Ask the assistant</h2>
        <p className="mt-1 text-sm text-slate-500">
          Answers are generated from the ingested standard excerpts (RAG) and cite clause + page.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            className={`${inputClass} flex-1`}
            value={askQuery}
            onChange={(e) => setAskQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ask()}
            placeholder="e.g. What does the standard require for gifts and hospitality?"
          />
          <PrimaryButton color="blue" onClick={ask}>
            {askBusy ? "Thinking..." : "Ask"}
          </PrimaryButton>
        </div>
        {askResult ? (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <p className="text-sm leading-6 text-slate-700 whitespace-pre-wrap">{askResult.answer}</p>
            {askResult.sources.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {askResult.sources.map((s, i) => (
                  <span
                    key={i}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600"
                  >
                    {s.standard_code ? `${s.standard_code} ` : ""}§{s.clause_code}
                    {s.page ? ` · p.${s.page}` : ""}
                  </span>
                ))}
              </div>
            )}
            <p className="mt-2 text-[11px] text-slate-400">model: {askResult.model}</p>
          </div>
        ) : null}
      </section>
      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <h2 className="text-base font-semibold text-slate-900">Ask the standard</h2>
          <p className="mt-1 text-sm text-slate-500">Use a topic, question, or clause number. Results include source pages.</p>
          <div className="mt-4 space-y-3">
            <Field label="Question or search terms">
              <input className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} placeholder="e.g. anti-bribery policy communication" />
            </Field>
            <Field label="Limit to clause (optional)">
              <input className={inputClass} value={clause} onChange={(e) => setClause(e.target.value)} placeholder="e.g. 5.2 or 8.2" />
            </Field>
            <PrimaryButton color="blue" onClick={search}>{busy ? "Working..." : "Search"}</PrimaryButton>
          </div>
          <div className="mt-5 space-y-3">
            {results.map((result, i) => (
              <article key={`${result.standard_code}-${result.clause_code}-${result.page}-${i}`} className="border-l-2 border-blue-400 pl-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {result.standard_code ? `${result.standard_code} ` : ""}§{result.clause_code} {result.title}
                  </h3>
                  <span className="shrink-0 text-xs text-slate-400">p. {result.page}</span>
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-600">{result.excerpt}</p>
              </article>
            ))}
            {results.length === 0 ? <p className="text-sm text-slate-400">Search results will appear here.</p> : null}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <h2 className="text-base font-semibold text-slate-900">Validate your details</h2>
          <p className="mt-1 text-sm text-slate-500">Paste a policy, procedure, register entry, or implementation summary.</p>
          <div className="mt-4 space-y-3">
            <Field label="Clause">
              <input className={inputClass} value={clause} onChange={(e) => setClause(e.target.value)} placeholder="e.g. 5.2" />
            </Field>
            <Field label="Details or evidence">
              <textarea className={inputClass} rows={7} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Describe what exists, who approved it, how it is communicated, and what records are retained..." />
            </Field>
            <PrimaryButton onClick={validate}>{busy ? "Checking..." : "Check completeness"}</PrimaryButton>
          </div>
          {validation ? (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900">§{validation.clause_code} {validation.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{validation.summary}</p>
                </div>
                <StatusBadge value={validation.result.replaceAll("_", " ")} />
              </div>
              <ul className="mt-4 space-y-2">
                {validation.requirements.map((item, index) => (
                  <li key={`${item.requirement}-${index}`} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <span className="leading-5 text-slate-700">{item.requirement}</span>
                      <StatusBadge value={item.status.replaceAll("_", " ")} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs leading-5 text-slate-500">Pages: {validation.pages.join(", ")} · {validation.limitation}</p>
            </div>
          ) : null}
          {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}
        </section>
      </div>
    </div>
  );
}
