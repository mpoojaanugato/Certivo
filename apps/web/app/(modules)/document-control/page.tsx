"use client";

import { useMemo, useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, StatusBadge, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Doc = {
  id: string;
  doc_no: string;
  title: string;
  revision: number;
  effective_date: string | null;
  status: string;
  clause_code: string | null;
};

type Proc = {
  id: string;
  proc_no: string;
  title: string;
  status: string;
  clause_code: string | null;
};

function fmt(d: string | null) {
  if (!d) return "—";
  const dt = new Date(d);
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replace(" ", "-");
}

export default function DocumentControlPage() {
  const { standard } = useStandard();
  const qms = standard.startsWith("ISO 9001");
  const [tab, setTab] = useState<"procedures" | "documents">("documents");
  const [q, setQ] = useState("");
  const docs = useList<Doc>(`/documents${q ? `?q=${encodeURIComponent(q)}` : ""}`);
  const procs = useList<Proc>("/procedures");
  const [openDoc, setOpenDoc] = useState(false);
  const [openProc, setOpenProc] = useState(false);

  const filtered = useMemo(() => docs.data, [docs.data]);

  return (
    <div>
      <PageHeader
        title="Document Control"
        subtitle={`Manage all controlled procedures and documents with full revision tracking (${standard} §7.5).`}
      />

      <div className="mb-4 inline-flex rounded-lg bg-slate-100 p-1">
        <TabBtn active={tab === "procedures"} onClick={() => setTab("procedures")}>
          📁 Procedures
        </TabBtn>
        <TabBtn active={tab === "documents"} onClick={() => setTab("documents")}>
          📄 Documents <span className="ml-1 text-emerald-600">{docs.data.length || ""}</span>
        </TabBtn>
      </div>

      {tab === "procedures" ? (
        <>
          <Toolbar
            primary="+ New Procedure"
            onPrimary={() => setOpenProc(true)}
            ghost="↑ Upload Procedure"
            searchPlaceholder="Search procedures..."
            onSearch={() => procs.reload()}
          />
          {procs.data.length === 0 ? (
            <EmptyState icon="📁" label="No procedures found." />
          ) : (
            <Table
              rows={procs.data.map((p) => [p.proc_no, p.title, p.clause_code || "—", p.status, p.id])}
              headers={["Proc #", "Title", "Clause", "Status", ""]}
              onDelete={async (id) => {
                await api(`/procedures/${id}`, { method: "DELETE" });
                procs.reload();
              }}
            />
          )}
        </>
      ) : (
        <>
          <Toolbar
            primary="+ New Document"
            onPrimary={() => setOpenDoc(true)}
            ghost="↑ Upload Document"
            searchPlaceholder="Search documents..."
            search={q}
            onSearchChange={setQ}
            onSearch={() => docs.reload()}
            filterLabel="All Categories"
          />
          <p className="mb-3 text-xs text-slate-500">
            Default numbering: <span className="font-medium text-slate-700">UC-DC-NNN</span>{" "}
            <button className="text-blue-600">Change</button>
            <span className="mx-2">·</span>
            Reserved:{" "}
            <span className="font-medium">
              {qms ? "001 Quality Policy · 002 Objectives · 003 QMS Manual" : "001 Anti-Bribery Policy · 002 Objectives · 003 ABMS Manual"}
            </span>
          </p>
          {filtered.length === 0 ? (
            <EmptyState label="No documents found." />
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="bg-navy-800 text-white">
                  <tr>
                    {["Doc #", "Title", "Rev", "Date", "Status", "Actions"].map((h) => (
                      <th key={h} className="px-4 py-3 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((d) => (
                    <tr key={d.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{d.doc_no}</td>
                      <td className="px-4 py-3">
                        {d.title} <span className="text-slate-300">✎</span>
                        {d.clause_code ? (
                          <span className="ml-2 text-[10px] text-slate-400">§{d.clause_code}</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{d.revision}</td>
                      <td className="px-4 py-3 text-slate-500">{fmt(d.effective_date)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge value={d.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <IconBtn>👁 View</IconBtn>
                          <IconBtn>✎</IconBtn>
                          <IconBtn
                            onClick={async () => {
                              await api(`/documents/${d.id}`, { method: "DELETE" });
                              docs.reload();
                            }}
                          >
                            🗑
                          </IconBtn>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <Modal open={openDoc} title="Create New Document" onClose={() => setOpenDoc(false)}>
        <DocForm
          onCancel={() => setOpenDoc(false)}
          onSave={async (body) => {
            await api("/documents", { method: "POST", body: JSON.stringify(body) });
            setOpenDoc(false);
            docs.reload();
          }}
        />
      </Modal>
      <Modal open={openProc} title="Create New Procedure" onClose={() => setOpenProc(false)}>
        <ProcForm
          onCancel={() => setOpenProc(false)}
          onSave={async (body) => {
            await api("/procedures", { method: "POST", body: JSON.stringify(body) });
            setOpenProc(false);
            procs.reload();
          }}
        />
      </Modal>
      {docs.error ? <p className="mt-3 text-sm text-red-600">API: {docs.error}. Start the FastAPI server on port 8000.</p> : null}
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md px-3 py-1.5 text-sm ${active ? "bg-white font-medium text-slate-900 shadow-sm ring-1 ring-blue-200" : "text-slate-500"}`}
    >
      {children}
    </button>
  );
}

function Toolbar({
  primary,
  onPrimary,
  ghost,
  searchPlaceholder,
  search,
  onSearchChange,
  onSearch,
  filterLabel,
}: {
  primary: string;
  onPrimary: () => void;
  ghost: string;
  searchPlaceholder: string;
  search?: string;
  onSearchChange?: (v: string) => void;
  onSearch: () => void;
  filterLabel?: string;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <PrimaryButton onClick={onPrimary}>{primary}</PrimaryButton>
      <GhostButton>{ghost}</GhostButton>
      <input
        value={search ?? ""}
        onChange={(e) => onSearchChange?.(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onSearch()}
        placeholder={searchPlaceholder}
        className={`${inputClass} max-w-md flex-1`}
      />
      {filterLabel ? (
        <select className={`${inputClass} w-40`}>
          <option>{filterLabel}</option>
        </select>
      ) : (
        <select className={`${inputClass} w-40`}>
          <option>All Statuses</option>
        </select>
      )}
    </div>
  );
}

function IconBtn({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50">
      {children}
    </button>
  );
}

function Table({
  headers,
  rows,
  onDelete,
}: {
  headers: string[];
  rows: (string | number)[][];
  onDelete: (id: string) => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-navy-800 text-white">
          <tr>
            {headers.map((h) => (
              <th key={h} className="px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={String(r[r.length - 1])} className="border-t">
              {r.slice(0, -1).map((c, i) => (
                <td key={i} className="px-4 py-3">
                  {String(c)}
                </td>
              ))}
              <td className="px-4 py-3">
                <button className="text-red-500" onClick={() => onDelete(String(r[r.length - 1]))}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DocForm({ onSave, onCancel }: { onSave: (b: object) => void; onCancel: () => void }) {
  const [title, setTitle] = useState("");
  const [clause, setClause] = useState("7.5");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ title, clause_code: clause, status: "active" });
      }}
    >
      <Field label="Title">
        <input required className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="ISO 37001:2025 clause">
        <input className={inputClass} value={clause} onChange={(e) => setClause(e.target.value)} />
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <GhostButton onClick={onCancel}>Cancel</GhostButton>
        <PrimaryButton type="submit" color="blue">
          Save
        </PrimaryButton>
      </div>
    </form>
  );
}

function ProcForm({ onSave, onCancel }: { onSave: (b: object) => void; onCancel: () => void }) {
  const [title, setTitle] = useState("");
  const [clause, setClause] = useState("7.5.3");
  const [owner, setOwner] = useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ title, clause_code: clause, owner, status: "draft" });
      }}
    >
      <Field label="Procedure title">
        <input required className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Clause">
          <input className={inputClass} value={clause} onChange={(e) => setClause(e.target.value)} />
        </Field>
        <Field label="Owner">
          <input className={inputClass} value={owner} onChange={(e) => setOwner(e.target.value)} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <GhostButton onClick={onCancel}>Cancel</GhostButton>
        <PrimaryButton type="submit">Save</PrimaryButton>
      </div>
    </form>
  );
}
