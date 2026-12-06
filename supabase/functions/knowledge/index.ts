// Supabase Edge Function: knowledge base (search / ask / validate / standards)
//
// Replaces the FastAPI /knowledge/* endpoints for serverless deployments.
// Vector retrieval goes through the match_knowledge_chunks Postgres RPC
// (pgvector HNSW); embeddings + chat use any OpenAI-compatible endpoint.
//
// Secrets (supabase secrets set):
//   EMBEDDING_BASE_URL, EMBEDDING_API_KEY, EMBEDDING_MODEL, EMBEDDING_DIMENSIONS
//   CHAT_BASE_URL (optional, defaults to EMBEDDING_BASE_URL)
//   CHAT_API_KEY   (optional, defaults to EMBEDDING_API_KEY)
//   CHAT_MODEL     (optional, defaults to EMBEDDING_MODEL)
//
// Ops: GET  ?op=standards
//       GET  ?op=search&q=..&standard=..&clause=..&limit=..
//       POST ?op=ask      { query, standard?, clause? }
//       POST ?op=validate { clause_code, details, standard? }

import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const EMBED_BASE = (Deno.env.get("EMBEDDING_BASE_URL") ?? "").replace(/\/+$/, "");
const EMBED_KEY = Deno.env.get("EMBEDDING_API_KEY") ?? "";
const EMBED_MODEL = Deno.env.get("EMBEDDING_MODEL") ?? "";
const EMBED_DIMS = parseInt(Deno.env.get("EMBEDDING_DIMENSIONS") ?? "768", 10);

const CHAT_BASE = (Deno.env.get("CHAT_BASE_URL") || EMBED_BASE).replace(/\/+$/, "");
const CHAT_KEY = Deno.env.get("CHAT_API_KEY") || EMBED_KEY;
const CHAT_MODEL = Deno.env.get("CHAT_MODEL") || EMBED_MODEL;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

async function embedQuery(query: string): Promise<number[]> {
  if (!EMBED_BASE || !EMBED_KEY || !EMBED_MODEL) {
    throw new Error("Embedding provider is not configured");
  }
  const res = await fetch(`${EMBED_BASE}/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${EMBED_KEY}` },
    body: JSON.stringify({ model: EMBED_MODEL, input: query, dimensions: EMBED_DIMS }),
  });
  if (!res.ok) throw new Error(`Embedding request failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  const vec = data.data[0].embedding as number[];
  return vec.length > EMBED_DIMS ? vec.slice(0, EMBED_DIMS) : vec;
}

async function chatCompletion(messages: { role: string; content: string }[]): Promise<string> {
  if (!CHAT_BASE || !CHAT_KEY || !CHAT_MODEL) {
    throw new Error("Chat model is not configured");
  }
  const res = await fetch(`${CHAT_BASE}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${CHAT_KEY}` },
    body: JSON.stringify({ model: CHAT_MODEL, messages, temperature: 0.2 }),
  });
  if (!res.ok) throw new Error(`Chat request failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message.content as string;
}

async function vectorSearch(
  db: SupabaseClient,
  query: string,
  opts: { standard?: string | null; clause?: string | null; limit?: number },
): Promise<Record<string, unknown>[]> {
  const vec = await embedQuery(query);
  const { data, error } = await db.rpc("match_knowledge_chunks", {
    query_embedding: vec,
    p_standard: opts.standard ?? null,
    p_clause: (opts.clause ?? "").replace(/^§/, "") || null,
    match_count: opts.limit ?? 10,
  });
  if (error) throw new Error(`Vector search failed: ${error.message}`);
  return (data ?? []).map((r: Record<string, unknown>) => ({
    standard_code: r.standard_code,
    clause_code: r.clause_code,
    title: r.clause_title ?? "",
    page: r.page,
    excerpt: r.excerpt,
    score: Math.round((Number(r.similarity) || 0) * 10000) / 10000,
  }));
}

// --- validate: keyword coverage check, ported from knowledge_base.py ---

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "in", "is", "of",
  "on", "or", "that", "the", "their", "this", "to", "with", "shall", "should", "must",
]);

function terms(value: string): Set<string> {
  return new Set(
    (value.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((t) => !STOP_WORDS.has(t)),
  );
}

function requirements(text: string): string[] {
  const sentences = text.split(/(?<=[.;])\s+/);
  const result: string[] = [];
  for (const raw of sentences) {
    const sentence = raw.trim().replace(/^[.;\s]+|[.;\s]+$/g, "");
    // "will" covers machine-translated editions that render "shall" as "will".
    if (sentence.length >= 30 && sentence.length <= 600 && /\b(shall|must|required to|will)\b/i.test(sentence)) {
      if (!result.includes(sentence)) result.push(sentence);
    }
    if (result.length >= 20) break;
  }
  return result;
}

async function validateClause(
  db: SupabaseClient,
  clauseCode: string,
  details: string,
  standard?: string | null,
) {
  const clause = clauseCode.trim().replace(/^§/, "");
  let q = db
    .from("knowledge_chunks")
    .select("clause_code,clause_title,page,chunk_index,content")
    .or(`clause_code.eq.${clause},clause_code.like.${clause}.*`)
    .order("chunk_index", { ascending: true })
    .limit(300);
  if (standard) q = q.eq("standard_code", standard);
  const { data: chunks, error } = await q;
  if (error) throw new Error(`Clause lookup failed: ${error.message}`);
  if (!chunks || chunks.length === 0) {
    throw new Error(`Clause ${clauseCode} was not found in the ingested standards`);
  }

  const source = chunks.map((c) => c.content).join(" ");
  const reqs = requirements(source);
  const detailTerms = terms(details);
  const checks = reqs.map((requirement) => {
    const reqTerms = [...terms(requirement)].filter((t) => t.length > 3);
    const matched = reqTerms.filter((t) => detailTerms.has(t)).sort();
    const ratio = matched.length / Math.max(1, reqTerms.length);
    return {
      requirement,
      status: ratio >= 0.45 ? "covered" : "missing_or_incomplete",
      matched_terms: matched.slice(0, 8),
    };
  });
  const missing = checks.filter((c) => c.status !== "covered").length;
  const pages = [...new Set(chunks.map((c) => c.page).filter((p): p is number => p != null))].sort((a, b) => a - b);
  return {
    clause_code: clauseCode,
    title: chunks[0].clause_title ?? "",
    result: missing ? "incomplete" : "no_obvious_gaps",
    summary: checks.length
      ? `${missing} of ${checks.length} extracted requirement(s) need more evidence.`
      : "No normative requirement sentence was extracted for this section.",
    requirements: checks,
    pages,
    limitation:
      "This is a text and keyword comparison against the ingested standard excerpts, not a certification or legal conformity assessment.",
  };
}

// --- handler ---

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  const authHeader = req.headers.get("Authorization") ?? "";
  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return json({ message: "Unauthorized" }, 401);

  const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const url = new URL(req.url);
  const op = url.searchParams.get("op") ?? "";

  try {
    if (op === "standards" && req.method === "GET") {
      const { data, error } = await db
        .from("knowledge_documents")
        .select("id,standard_code,title,source_filename,status,chunk_count,created_at")
        .order("standard_code");
      if (error) throw new Error(error.message);
      return json(data ?? []);
    }

    if (op === "search" && req.method === "GET") {
      const q = url.searchParams.get("q") ?? "";
      if (!q.trim()) return json({ message: "q is required" }, 400);
      const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? "10", 10) || 10, 1), 50);
      const results = await vectorSearch(db, q, {
        standard: url.searchParams.get("standard"),
        clause: url.searchParams.get("clause"),
        limit,
      });
      return json(results);
    }

    if (op === "ask" && req.method === "POST") {
      const body = await req.json();
      const query = String(body.query ?? "").trim();
      if (!query) return json({ message: "query is required" }, 400);
      const chunks = await vectorSearch(db, query, {
        standard: body.standard ?? null,
        clause: body.clause ?? null,
        limit: 6,
      });
      if (!chunks.length) {
        return json({
          answer: "No relevant excerpts were found in the ingested standards for this question.",
          sources: [],
          model: CHAT_MODEL,
        });
      }
      const context = chunks
        .map(
          (c, i) =>
            `[Excerpt ${i + 1} — ${c.standard_code ?? ""} §${c.clause_code} ${c.title} (page ${c.page})]\n${c.excerpt}`,
        )
        .join("\n\n");
      const answer = await chatCompletion([
        {
          role: "system",
          content:
            "You are an expert assistant on management-system standards " +
            "(ISO 37001 anti-bribery, ISO 9001 quality, ISO 27001 information security, and related standards). " +
            "Answer the user's question using ONLY the provided standard excerpts. " +
            "Cite the clause code and page for every claim (e.g. '§8.2, p. 14'). " +
            "If the excerpts do not cover the question, say so explicitly. " +
            "This is informational guidance, not certification or legal advice.",
        },
        { role: "user", content: `Standard excerpts:\n\n${context}\n\nQuestion: ${query}` },
      ]);
      return json({
        answer,
        sources: chunks.map((c) => ({
          standard_code: c.standard_code,
          clause_code: c.clause_code,
          title: c.title ?? "",
          page: c.page,
          score: c.score,
        })),
        model: CHAT_MODEL,
      });
    }

    if (op === "validate" && req.method === "POST") {
      const body = await req.json();
      const clauseCode = String(body.clause_code ?? "").trim();
      const details = String(body.details ?? "").trim();
      if (!clauseCode || !details) return json({ message: "clause_code and details are required" }, 400);
      const standard = body.standard ?? url.searchParams.get("standard");
      return json(await validateClause(db, clauseCode, details, standard));
    }

    return json({ message: `Unknown op: ${op}` }, 404);
  } catch (err) {
    return json({ message: err instanceof Error ? err.message : "Internal error" }, 502);
  }
});
