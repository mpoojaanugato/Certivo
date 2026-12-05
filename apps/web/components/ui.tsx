"use client";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.03em] text-slate-900">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
      </div>
      {actions}
    </div>
  );
}

export function EmptyState({ icon = "📁", label }: { icon?: string; label: string }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/80 text-slate-400 shadow-soft">
      <div className="mb-2 text-2xl opacity-60">{icon}</div>
      <div className="text-sm font-medium">{label}</div>
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-6 pt-16 backdrop-blur-sm">
      <div className="max-h-[calc(100vh-4rem)] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-soft ring-1 ring-slate-200">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-slate-700">{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100";

export function PrimaryButton({
  children,
  onClick,
  type = "button",
  color = "navy",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  color?: "navy" | "blue";
}) {
  const cls =
    color === "blue"
      ? "bg-[linear-gradient(135deg,#2f6fed_0%,#4a8af7_100%)] hover:brightness-110"
      : "bg-[linear-gradient(135deg,#0f233d_0%,#183456_100%)] hover:brightness-110";
  return (
    <button type={type} onClick={onClick} className={`${cls} rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white shadow-glow`}>
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-xl border border-slate-200 bg-white/80 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
    >
      {children}
    </button>
  );
}

export function StatusBadge({ value }: { value: string }) {
  const v = value.toLowerCase();
  const cls =
    v === "active" || v === "completed"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : v === "open" || v === "overdue"
        ? "bg-red-50 text-red-700 border-red-200"
        : "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${cls}`}>
      {value}
    </span>
  );
}
