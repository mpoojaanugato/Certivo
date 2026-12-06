"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Item = { id: string; source: string | null; summary: string | null; score: number | null };

export default function CustomerPage() {
  const { standard } = useStandard();
  const qms = standard.startsWith("ISO 9001");
  const { data, reload } = useList<Item>("/v1/feedback");
  const [open, setOpen] = useState(false);
  return (
    <div>
      <PageHeader
        title="Customer Satisfaction"
        subtitle={
          qms
            ? `Customer satisfaction monitoring and feedback analysis (${standard} §9.1.2).`
            : "Stakeholder feedback register — extensible module for ISO 37001 monitoring (§9.1)."
        }
        actions={<PrimaryButton color="blue" onClick={() => setOpen(true)}>+ Add Feedback</PrimaryButton>}
      />
      {data.length === 0 ? (
        <EmptyState label="No feedback recorded yet." />
      ) : (
        <ul className="space-y-2">
          {data.map((i) => (
            <li key={i.id} className="rounded-xl border bg-white p-4">
              <div className="font-medium">
                {i.source} · {i.score}/5
              </div>
              <div className="text-sm text-slate-600">{i.summary}</div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={open} title="Add Feedback" onClose={() => setOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            await api("/v1/feedback", {
              method: "POST",
              body: JSON.stringify({
                source: fd.get("source"),
                summary: fd.get("summary"),
                score: Number(fd.get("score")),
              }),
            });
            setOpen(false);
            reload();
          }}
        >
          <Field label="Source">
            <input name="source" className={inputClass} placeholder="customer / regulator / employee" />
          </Field>
          <Field label="Score (1–5)">
            <input name="score" type="number" min={1} max={5} defaultValue={4} className={inputClass} />
          </Field>
          <Field label="Summary">
            <textarea name="summary" className={inputClass} rows={3} />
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
