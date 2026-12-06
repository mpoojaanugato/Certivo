"use client";

import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { MODULES } from "@/lib/catalog";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

export default function DashboardPage() {
  const { standard, profile } = useStandard();
  const docs = useList<{ id: string }>("/documents");
  const ncrs = useList<{ id: string; status: string }>("/ncrs");
  const clauses = useList<{ code: string; title: string }>(`/clauses?standard=${encodeURIComponent(standard)}`);
  const open = ncrs.data.filter((n) => n.status === "open").length;

  const groups = [
    {
      title: "Governance & Leadership",
      items: MODULES.filter((m) => ["policy", "management-review", "hr", "communication"].includes(m.id)),
    },
    {
      title: "Operational Controls",
      items: MODULES.filter((m) => ["document-control", "suppliers", "process-control", "calibration", "ncr"].includes(m.id)),
    },
    {
      title: "Monitoring & Improvement",
      items: MODULES.filter((m) => ["audit", "customer-satisfaction"].includes(m.id)),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={`${profile.name} — ${standard}.`}
      />
      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card label="Controlled documents" value={docs.data.length} href="/document-control" />
        <Card label="Open NCRs" value={open} href="/ncr" />
        <Card label="Clauses in catalog" value={clauses.data.length} href="/document-control" />
      </div>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Management System</h2>
      <div className="space-y-6">
        {groups.map((group) => (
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
