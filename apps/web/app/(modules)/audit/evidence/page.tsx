"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

type AuditPlan = { id: string; audit_number: string };

export default function AuditEvidenceEntryPage() {
  const router = useRouter();

  useEffect(() => {
    api<AuditPlan[]>("/v1/audit-planning")
      .then((audits) => {
        const audit = audits[0];
        router.replace(audit ? `/audit/evidence/${audit.id}` : "/audit/evidence/AUD-2026-001");
      })
      .catch(() => router.replace("/audit/evidence/AUD-2026-001"));
  }, [router]);

  return <div className="text-sm text-slate-500">Opening the latest audit evidence...</div>;
}
