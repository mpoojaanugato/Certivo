"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { STANDARDS, standardByCode, type StandardDef } from "@/lib/catalog";

const STANDARD_KEY = "certivo.standard";
const DEFAULT_STANDARD = "ISO 37001:2025";

type StandardContextValue = {
  standard: string;
  profile: StandardDef;
  setStandard: (code: string) => void;
};

const StandardContext = createContext<StandardContextValue | null>(null);

export function StandardProvider({ children }: { children: ReactNode }) {
  const [standard, setStandardState] = useState<string>(DEFAULT_STANDARD);

  useEffect(() => {
    const saved = window.localStorage.getItem(STANDARD_KEY);
    if (saved && STANDARDS.some((s) => s.code === saved)) {
      setStandardState(saved);
    }
  }, []);

  const setStandard = useCallback((code: string) => {
    setStandardState(code);
    window.localStorage.setItem(STANDARD_KEY, code);
  }, []);

  const value = useMemo<StandardContextValue>(
    () => ({ standard, profile: standardByCode(standard), setStandard }),
    [standard, setStandard],
  );

  return <StandardContext.Provider value={value}>{children}</StandardContext.Provider>;
}

export function useStandard(): StandardContextValue {
  const ctx = useContext(StandardContext);
  if (!ctx) throw new Error("useStandard must be used within StandardProvider");
  return ctx;
}

/** Standard-aware UI terms for shared module pages. */
export function useSystemTerms() {
  const { standard, profile } = useStandard();
  const isQms = standard.startsWith("ISO 9001");
  return {
    standard,
    isQms,
    /** Short acronym for the management system, e.g. "ABMS" / "QMS". */
    acronym: isQms ? "QMS" : "ABMS",
    /** Label for the system-relevance field ("ABMS relevance" / "System relevance"). */
    relevanceLabel: isQms ? "System relevance" : "ABMS relevance",
    /** Default policy title for auto-generation / new-policy forms. */
    defaultPolicyTitle: isQms ? "Quality Policy" : "Anti-Bribery Policy",
    /** Heading for the improvement-opportunities board. */
    opportunitiesTitle: isQms ? "Improvement Opportunities" : "ABMS Improvement Opportunities",
    /** Subtitle for the Context, Leadership & Planning page. */
    planningSubtitle: isQms
      ? "Manage policy, objectives, interested parties, risks and opportunities."
      : "Manage policy, objectives, interested parties, bribery risks, and improvement opportunities.",
    /** Placeholder for new-objective forms. */
    objectivePlaceholder: isQms
      ? "Improve customer satisfaction score"
      : "Increase anti-bribery training completion",
    profile,
  };
}
