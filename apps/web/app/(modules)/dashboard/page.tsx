"use client";

import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { STANDARDS } from "@/lib/catalog";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

const NAV_ONLY = new Set(["dashboard", "knowledge-base"]);

export default function DashboardPage() {
  const { standard, profile } = useStandard();
  const docs = useList<{ id: string }>("/documents");
  const ncrs = useList<{ id: string; status: string }>("/ncrs");
  const clauses37001 = useList<{ code: string }>(`/clauses?standard=${encodeURIComponent(STANDARDS[0].code)}`);
  const clauses9001 = useList<{ code: string }>(`/clauses?standard=${encodeURIComponent(STANDARDS[1].code)}`);
  const clauseCounts = [clauses37001.data.length, clauses9001.data.length];
  const activeClauseCount = clauseCounts[STANDARDS.findIndex((s) => s.code === standard)] ?? 0;
  const open = ncrs.data.filter((n) => n.status === "open").length;
  const qms = standard.startsWith("ISO 9001");

  const sections: { title: string; items: typeof profile.modules }[] = [];
  for (const m of profile.modules) {
    if (NAV_ONLY.has(m.id)) continue;
    const last = sections[sections.length - 1];
    if (last && last.title === m.section) last.items.push(m);
    else sections.push({ title: m.section, items: [m] });
  }

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={`${profile.name} — ${standard}.`}
      />
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card label="Controlled documents" value={docs.data.length} href="/document-control" />
        <Card label={qms ? "Open nonconformities" : "Open NCRs"} value={open} href="/ncr" />
        <Card label="Clauses in catalog" value={activeClauseCount} href="/document-control" />
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Standards Coverage</h2>
      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {STANDARDS.map((s, i) => (
          <Link
            key={s.code}
            href="/knowledge-base"
            className={`rounded-xl border bg-white p-4 transition hover:shadow-sm ${s.code === standard ? "border-blue-300 ring-1 ring-blue-200" : "border-slate-200"}`}
          >
            <div className="flex items-center justify-between">
              <div className="font-medium text-slate-900">{s.name}</div>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">{s.code}</span>
            </div>
            <div className="mt-1 text-sm text-slate-500">{s.systemName}</div>
            <div className="mt-2 text-xs text-slate-400">
              {clauseCounts[i]} clauses · {s.modules.length} modules{s.code === standard ? " · active" : ""}
            </div>
          </Link>
        ))}
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{profile.systemName}</h2>
      <div className="space-y-6">
        {sections.map((group) => (
          <div key={group.title}>
            <div className="mb-3 border-b border-slate-200 pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{group.title}</h3>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {group.items.map((m) => (
                <Link key={m.id} href={m.href} className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-200 hover:shadow-sm">
                  <div className="font-medium text-slate-900">{m.label}</div>
                  <div className="mt-1 text-sm text-slate-500">{m.description}</div>
                  <div className="mt-2 text-[11px] text-slate-400">Clauses {m.clauses.join(", ")}</div>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Card({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href} className="rounded-xl border bg-white p-5 hover:border-blue-200">
      <div className="text-3xl font-semibold">{value}</div>
      <div className="text-sm text-slate-500">{label}</div>
    </Link>
  );
}
