import { authEnabled, supabase } from "@/lib/supabase";

export const API_BASE =
  typeof window === "undefined"
    ? process.env.API_PROXY_TARGET || "http://localhost:8000"
    : "/backend";

const ORG_KEY = "ams.org_id";

export async function authHeaders(): Promise<Record<string, string>> {
  if (typeof window === "undefined") return {};
  const headers: Record<string, string> = {};
  const orgId = window.localStorage.getItem(ORG_KEY);
  if (orgId) headers["X-Org-Id"] = orgId;
  if (authEnabled && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;
  }
  return headers;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}
