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
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export type OrgMembership = {
  id: string;
  name: string;
  slug: string;
  doc_prefix: string;
  role: string;
};

export type Me = {
  user: { id: string; email: string };
  orgs: OrgMembership[];
  active_org_id: string | null;
  role: string | null;
  auth_mode: string;
};

const ORG_KEY = "ams.org_id";

type OrgContextValue = {
  loading: boolean;
  me: Me | null;
  orgs: OrgMembership[];
  currentOrg: OrgMembership | null;
  role: string | null;
  setCurrentOrg: (orgId: string) => void;
  createOrg: (name: string, seedSampleData?: boolean) => Promise<OrgMembership>;
  refresh: () => Promise<void>;
};

const OrgContext = createContext<OrgContextValue>({
  loading: true,
  me: null,
  orgs: [],
  currentOrg: null,
  role: null,
  setCurrentOrg: () => {},
  createOrg: async () => {
    throw new Error("not ready");
  },
  refresh: async () => {},
});

export function OrgProvider({ children }: { children: ReactNode }) {
  const { loading: authLoading, session } = useAuth();
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setMe(await api<Me>("/auth/me"));
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    // In dev mode (no Supabase) there is no session — the API still resolves
    // a dev tenant, so we fetch /auth/me unconditionally.
    refresh();
  }, [authLoading, session, refresh]);

  const orgs = me?.orgs ?? [];
  const storedOrgId = typeof window !== "undefined" ? window.localStorage.getItem(ORG_KEY) : null;
  const currentOrg =
    orgs.find((o) => o.id === storedOrgId) ??
    orgs.find((o) => o.id === me?.active_org_id) ??
    orgs[0] ??
    null;

  // Keep the API header and localStorage in sync with the resolved org.
  useEffect(() => {
    if (currentOrg && typeof window !== "undefined") {
      window.localStorage.setItem(ORG_KEY, currentOrg.id);
    }
  }, [currentOrg]);

  const setCurrentOrg = useCallback((orgId: string) => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(ORG_KEY, orgId);
    // Tenant switch: reload so every page refetches with the new org header.
    window.location.reload();
  }, []);

  const createOrg = useCallback(
    async (name: string, seedSampleData = false) => {
      const org = await api<OrgMembership>("/orgs", {
        method: "POST",
        body: JSON.stringify({ name, seed_sample_data: seedSampleData }),
      });
      await refresh();
      return org;
    },
    [refresh]
  );

  const value = useMemo(
    () => ({
      loading: authLoading || loading,
      me,
      orgs,
      currentOrg,
      role: me?.role ?? currentOrg?.role ?? null,
      setCurrentOrg,
      createOrg,
      refresh,
    }),
    [authLoading, loading, me, orgs, currentOrg, setCurrentOrg, createOrg, refresh]
  );

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
}

export function useOrg() {
  return useContext(OrgContext);
}
