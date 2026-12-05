import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Supabase client for auth. When the env vars are not configured the app runs
 * in local dev mode: the API scopes requests to a synthetic dev tenant and no
 * login is required.
 */
function createSupabaseClient(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  try {
    return createClient(url, anonKey);
  } catch (err) {
    console.error("Invalid Supabase configuration — running without auth:", err);
    return null;
  }
}

export const supabase: SupabaseClient | null = createSupabaseClient();

export const authEnabled = Boolean(supabase);
