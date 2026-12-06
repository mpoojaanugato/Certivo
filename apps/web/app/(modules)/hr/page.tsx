"use client";

import { useState } from "react";
import { EmptyState, Field, GhostButton, Modal, PageHeader, PrimaryButton, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { useStandard } from "@/lib/standard";
import { useList } from "@/lib/useList";

type Person = {
  id: string;
  full_name: string;
  role: string | null;
  department: string | null;
  competence_status: string | null;
  last_training: string | null;
};

export default function HrPage() {
  const { standard } = useStandard();
  const qms = standard.startsWith("ISO 9001");
  const { data, reload } = useList<Person>("/v1/personnel");
  const [open, setOpen] = useState(false);
  return (
    <div>
      <PageHeader
        title="HR Management"
        subtitle={
          qms
            ? `Competence, awareness and organizational knowledge (${standard} §7.2–7.3).`
            : "Competence, employment screening, awareness and anti-bribery training (ISO 37001 §7.2–7.3)."
        }
        actions={<PrimaryButton color="blue" onClick={() => setOpen(true)}>+ Add Person</PrimaryButton>}
      />
      {data.length === 0 ? (
        <EmptyState icon="👤" label="No personnel records yet." />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-800 text-white">
              <tr>
                {["Name", "Role", "Department", "Competence", "Last training"].map((h) => (
                  <th key={h} className="px-4 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{p.full_name}</td>
                  <td className="px-4 py-3">{p.role}</td>
                  <td className="px-4 py-3">{p.department}</td>
                  <td className="px-4 py-3">{p.competence_status}</td>
                  <td className="px-4 py-3">{p.last_training || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={open} title="Add Person" onClose={() => setOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            await api("/v1/personnel", {
              method: "POST",
              body: JSON.stringify({
                full_name: fd.get("full_name"),
                role: fd.get("role"),
                department: fd.get("department"),
                competence_status: "pending",
              }),
            });
            setOpen(false);
            reload();
          }}
        >
          <Field label="Full name">
            <input name="full_name" required className={inputClass} />
          </Field>
          <Field label="Role">
            <input name="role" className={inputClass} />
          </Field>
          <Field label="Department">
            <input name="department" className={inputClass} />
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
