"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

type AuditPlan = { id: string; audit_number: string };

export default function AuditChecklistEntryPage() {
  const router = useRouter();

  useEffect(() => {
    api<AuditPlan[]>("/v1/audit-planning")
      .then((audits) => {
        const audit = audits[0];
        router.replace(audit ? `/audit/checklist/${audit.id}` : "/audit/checklist/AUD-2026-001");
      })
      .catch(() => router.replace("/audit/checklist/AUD-2026-001"));
  }, [router]);

  return <div className="text-sm text-slate-500">Opening the latest audit checklist...</div>;
}
