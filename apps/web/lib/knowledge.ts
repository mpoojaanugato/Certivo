import { FunctionsFetchError, FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { api } from "./api";

export type SearchResult = {
  standard_code?: string;
  clause_code: string;
  title: string;
  page: number;
  excerpt: string;
  score: number;
};

export type Validation = {
  clause_code: string;
  title: string;
  result: string;
  summary: string;
  requirements: { requirement: string; status: string; matched_terms: string[] }[];
  pages: number[];
  limitation: string;
};

export type Standard = {
  id: string;
  standard_code: string;
  title: string;
  status: string;
  chunk_count: number;
};

export type AskResult = {
  answer: string;
  sources: {
    standard_code?: string;
    clause_code?: string;
    title: string;
    page?: number;
    score: number;
  }[];
  model: string;
};

/**
 * Knowledge-base calls go to the Supabase Edge Function when Supabase is
 * configured (serverless/Vercel deployment), and fall back to the FastAPI
 * /knowledge/* endpoints for local development.
 */
async function invokeEdge<T>(
  path: string,
  init?: { method?: "GET" | "POST"; body?: Record<string, unknown> },
): Promise<T> {
  const { data, error } = await supabase!.functions.invoke<T>(`knowledge?${path}`, {
    method: init?.method ?? "GET",
    body: init?.body,
  });
  if (error) {
    // Function not deployed / unreachable -> caller falls back to FastAPI.
    const status = (error as { context?: Response }).context?.status;
    if (error instanceof FunctionsFetchError || (error instanceof FunctionsHttpError && status === 404)) {
      throw new EdgeUnavailableError(error.message);
    }
    let message = error.message;
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) {
        const payload = await ctx.json();
        if (payload?.message) message = payload.message;
      }
    } catch {
      /* keep default message */
    }
    throw new Error(message);
  }
  return data as T;
}

class EdgeUnavailableError extends Error {}

/** Use the edge function when reachable; fall back to FastAPI when it isn't deployed. */
async function edgeOrApi<T>(edge: () => Promise<T>, fallback: () => Promise<T>): Promise<T> {
  if (!supabase) return fallback();
  try {
    return await edge();
  } catch (err) {
    if (err instanceof EdgeUnavailableError) return fallback();
    throw err;
  }
}

export function listStandards(): Promise<Standard[]> {
  return edgeOrApi(
    () => invokeEdge<Standard[]>("op=standards"),
    () => api<Standard[]>("/knowledge/standards"),
  );
}

export function searchKnowledge(
  query: string,
  opts: { clause?: string; standard?: string; limit?: number } = {},
): Promise<SearchResult[]> {
  const params = new URLSearchParams({ q: query });
  if (opts.clause) params.set("clause", opts.clause);
  if (opts.standard) params.set("standard", opts.standard);
  if (opts.limit) params.set("limit", String(opts.limit));
  const fastapi = new URLSearchParams({ query });
  if (opts.clause) fastapi.set("clause", opts.clause);
  if (opts.standard) fastapi.set("standard", opts.standard);
  if (opts.limit) fastapi.set("limit", String(opts.limit));
  return edgeOrApi(
    () => invokeEdge<SearchResult[]>(`op=search&${params}`),
    () => api<SearchResult[]>(`/knowledge/search?${fastapi}`),
  );
}

export function askKnowledge(payload: {
  query: string;
  standard?: string;
  clause?: string;
}): Promise<AskResult> {
  return edgeOrApi(
    () => invokeEdge<AskResult>("op=ask", { method: "POST", body: payload }),
    () => api<AskResult>("/knowledge/ask", { method: "POST", body: JSON.stringify(payload) }),
  );
}

export function validateKnowledge(
  clauseCode: string,
  details: string,
  standard?: string,
): Promise<Validation> {
  const body = { clause_code: clauseCode, details };
  const qs = standard ? `?standard=${encodeURIComponent(standard)}` : "";
  return edgeOrApi(
    () => invokeEdge<Validation>(`op=validate${qs}`, { method: "POST", body }),
    () => api<Validation>(`/knowledge/validate${qs}`, { method: "POST", body: JSON.stringify(body) }),
  );
}
