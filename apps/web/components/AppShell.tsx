"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Sidebar } from "./Sidebar";
import { useAuth } from "@/lib/auth";
import { useOrg } from "@/lib/org";
import { authEnabled } from "@/lib/supabase";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { orgs, currentOrg, setCurrentOrg, createOrg, role, loading: orgLoading } = useOrg();
  const { email, signOut } = useAuth();
  const router = useRouter();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    window.localStorage.removeItem("ams.org_id");
    router.replace("/login");
    router.refresh();
  };

  const handleCreateOrg = async () => {
    if (!newOrgName.trim()) return;
    setBusy(true);
    try {
      const org = await createOrg(newOrgName.trim());
      setCurrentOrg(org.id);
    } finally {
      setBusy(false);
      setCreating(false);
      setNewOrgName("");
      setSwitcherOpen(false);
    }
  };

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-transparent md:flex-row">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/80 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex items-center gap-3">
              <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.9)]" />
              {orgs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSwitcherOpen((v) => !v)}
                  className="text-sm font-semibold text-slate-800 hover:text-blue-700"
                >
                  {currentOrg?.name ?? "Select organization"} ▾
                </button>
              ) : (
                <span className="text-sm font-semibold text-slate-800">
                  {currentOrg?.name ?? (orgLoading ? "Loading…" : "No organization")}
                </span>
              )}

              {switcherOpen && (
                <div className="absolute left-0 top-9 z-30 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                  {orgs.map((org) => (
                    <button
                      key={org.id}
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        if (org.id !== currentOrg?.id) setCurrentOrg(org.id);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50 ${
                        org.id === currentOrg?.id ? "font-semibold text-blue-700" : "text-slate-700"
                      }`}
                    >
                      <span>{org.name}</span>
                      <span className="text-[10px] uppercase tracking-wide text-slate-400">{org.role}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCreating((v) => !v)}
                    className="mt-1 w-full rounded-lg border border-dashed border-slate-300 px-3 py-2 text-left text-sm text-slate-500 hover:bg-slate-50"
                  >
                    + New organization
                  </button>
                  {creating && (
                    <div className="mt-2 flex gap-2">
                      <input
                        autoFocus
                        value={newOrgName}
                        onChange={(e) => setNewOrgName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleCreateOrg()}
                        placeholder="Organization name"
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        disabled={busy || !newOrgName.trim()}
                        onClick={handleCreateOrg}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        Create
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <div className="text-xs font-medium text-slate-600">{email ?? currentOrg?.name}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400">{role ?? "member"}</div>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">
                {currentOrg?.doc_prefix ?? "ABMS"}
              </div>
              {authEnabled && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                >
                  Sign out
                </button>
              )}
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}
