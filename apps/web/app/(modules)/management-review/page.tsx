"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Review = { id: string; title: string; scheduled_on: string | null; status: string; year: number };

export default function ReviewPage() {
  const { standard } = useStandard();
  const qms = standard.startsWith("ISO 9001");
  const [year, setYear] = useState(2026);
  const { data, reload } = useList<Review>(`/v1/reviews?year=${year}`);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"planned" | "minutes">("planned");

  return (
    <div>
      <PageHeader
        title="Management Review"
        subtitle={`Schedule reviews, record minutes, and track action items (${standard} §9.3).`}
        actions={<PrimaryButton color="blue" onClick={() => setOpen(true)}>+ New Review</PrimaryButton>}
      />
      <div className="mb-3 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">📄 DOCUMENT #: UC-DC-014</div>
      <select className={`${inputClass} mb-3 w-28`} value={year} onChange={(e) => setYear(Number(e.target.value))}>
        <option>2026</option>
      </select>
      <div className="mb-4 inline-flex rounded-lg bg-slate-100 p-1 text-sm">
        <button className={`rounded-md px-3 py-1.5 ${tab === "planned" ? "bg-white font-medium shadow-sm" : "text-slate-500"}`} onClick={() => setTab("planned")}>
          Planned Reviews
        </button>
        <button className={`rounded-md px-3 py-1.5 ${tab === "minutes" ? "bg-white font-medium shadow-sm" : "text-slate-500"}`} onClick={() => setTab("minutes")}>
          Minutes Repository
        </button>
      </div>
      {tab === "minutes" ? (
        <EmptyState icon="📅" label="Minutes repository is empty." />
      ) : data.length === 0 ? (
        <EmptyState icon="⏱" label={`No planned reviews for ${year}.`} />
      ) : (
        <ul className="space-y-2">
          {data.map((r) => (
            <li key={r.id} className="rounded-xl border bg-white p-4">
              <div className="font-medium">{r.title}</div>
              <div className="text-sm text-slate-500">
                {r.scheduled_on || "unscheduled"} · {r.status}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={open} title="New Review" onClose={() => setOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            await api("/v1/reviews", {
              method: "POST",
              body: JSON.stringify({
                year,
                title: fd.get("title"),
                scheduled_on: fd.get("scheduled_on") || null,
                status: "planned",
              }),
            });
            setOpen(false);
            reload();
          }}
        >
          <Field label="Title">
            <input name="title" required className={inputClass} defaultValue={qms ? "Top management QMS review" : "Governing body ABMS review"} />
          </Field>
          <Field label="Scheduled on">
            <input name="scheduled_on" type="date" className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2">
            <GhostButton onClick={() => setOpen(false)}>Cancel</GhostButton>
            <PrimaryButton type="submit" color="blue">
              Save
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
