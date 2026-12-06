"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { STANDARDS, type ModuleDef } from "@/lib/catalog";
import { useOrg } from "@/lib/org";
import { useStandard } from "@/lib/standard";

const ICONS: Record<string, string> = {
  dashboard: "▦",
  "knowledge-base": "⌕",
  policies: "📄", objectives: "◎", "interested-parties": "♧", "risk-management": "⚠", "opportunity-management": "↗",
  "anti-bribery-controls": "◈", "due-diligence": "✓", "financial-controls": "▣", "non-financial-controls": "⌘", "gifts-hospitality": "◇", "donations-sponsorships": "◌", "business-associates": "♙",
  "roles-responsibilities": "♙", competence: "◆", training: "▤", awareness: "◉", "reporting-channels": "◔", allegations: "!", cases: "□", investigation: "⌕",
  kpis: "%", "compliance-monitoring": "◌", "internal-audit": "☷", "management-review": "▣", "audit-planning": "⌗", "audit-checklist": "☑", "audit-evidence": "▤", "audit-findings": "!", "corrective-actions": "↻", "audit-report": "▥",
};

export function Sidebar() {
  const pathname = usePathname();
  const { currentOrg } = useOrg();
  const { standard, profile, setStandard } = useStandard();
  const modules = profile.modules;
  const sections = Array.from(new Set(modules.map((m) => m.section)));

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const isOpen = (section: string) => openGroups[section] ?? sections.indexOf(section) < 3;

  const toggleGroup = (title: string) => {
    setOpenGroups((current) => ({
      ...current,
      [title]: !isOpen(title),
    }));
  };

  return (
    <aside className="w-full shrink-0 border-b border-slate-200/80 bg-[linear-gradient(180deg,#0f233d_0%,#122d4a_100%)] text-slate-200 shadow-soft md:h-screen md:w-[248px] md:border-b-0 md:border-r md:overflow-y-auto">
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#2f6fed_0%,#53d4ff_100%)] text-base font-black text-white shadow-glow">
          C
        </div>
        <div>
          <div className="text-sm font-bold tracking-[0.14em] text-white">Certivo</div>
          <div className="text-[10px] uppercase tracking-[0.24em] text-sky-200/80">ISO Compliance</div>
        </div>
      </div>

      <div className="border-b border-white/10 px-4 py-4">
        <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">Company</div>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm font-medium text-white">{currentOrg?.name ?? "Organization"}</span>
          <span className="rounded-full bg-amber-400/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-900">
            Trial
          </span>
        </div>
        <label className="mt-3 block">
          <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">Standard</span>
          <select
            value={standard}
            onChange={(e) => setStandard(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-xs font-medium text-white outline-none [&>option]:text-slate-900"
          >
            {STANDARDS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-1 md:block">
        <div className="px-3 py-3">
          <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">{profile.systemName}</div>
          <div className="space-y-2">
            {sections.map((section) => {
              const items = modules.filter((item) => item.section === section);
              const open = isOpen(section);

              return (
                <div key={section} className="overflow-hidden rounded-xl border border-white/8 bg-white/[0.03]">
                  <button
                    type="button"
                    onClick={() => toggleGroup(section)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
                    aria-expanded={open}
                  >
                    <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-400">{section}</span>
                    <span className="text-xs text-slate-300">{open ? "−" : "+"}</span>
                  </button>

                  {open && (
                    <nav className="grid gap-1 border-t border-white/8 px-2 pb-2 pt-2 sm:grid-cols-2 md:block">
                      {items.map((item) => {
                        const [itemPath, itemQuery] = item.href.split("?");
                        const currentQuery = typeof window === "undefined" ? "" : window.location.search.slice(1);
                        const active = (pathname === itemPath || pathname.startsWith(itemPath + "/")) && (!itemQuery || itemQuery === currentQuery);
                        return (
                          <Link
                            key={item.id}
                            href={item.href}
                            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-colors ${
                              active
                                ? "bg-[linear-gradient(135deg,#2f6fed_0%,#4a8af7_100%)] font-semibold text-white shadow-glow"
                                : "text-slate-300 hover:bg-white/5 hover:text-white"
                            }`}
                          >
                            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/6 text-center text-xs">
                              {ICONS[item.id] ?? "•"}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </Link>
                        );
                      })}
                    </nav>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}

function NavBlock({
  title,
  items,
  pathname,
}: {
  title: string;
  items: ModuleDef[];
  pathname: string;
}) {
  return (
    <div className="px-3 py-3">
      <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">{title}</div>
      <nav className="grid gap-1 sm:grid-cols-2 md:block">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-colors ${
                active
                  ? "bg-[linear-gradient(135deg,#2f6fed_0%,#4a8af7_100%)] font-semibold text-white shadow-glow"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/6 text-center text-xs">
                {ICONS[item.id]}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
