import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Google sign-in and cloud sync are optional — guest/localStorage mode
 * must keep working even if these were never configured. */
export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/** Browser-side Supabase client — safe to call from any client component.
 * Returns null when NEXT_PUBLIC_SUPABASE_URL / _ANON_KEY aren't set, so
 * callers can fall back to guest mode instead of crashing. Cheap to
 * construct, so no singleton caching here (matches @supabase/ssr's own
 * recommendation for the browser client). */
export function createClient(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
