import { createClient } from "@supabase/supabase-js";

/** Service-role Supabase client — bypasses RLS and can perform admin
 * operations like deleting an `auth.users` row. SUPABASE_SERVICE_ROLE_KEY
 * is a server-only secret (no NEXT_PUBLIC_ prefix, so Next.js never
 * inlines it into client bundles). Import this ONLY from route handlers
 * (or other server-only code) — never from a "use client" component or
 * anything reachable from one. */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("Supabase admin client is not configured.");
  }
  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
