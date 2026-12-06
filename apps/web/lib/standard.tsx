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
