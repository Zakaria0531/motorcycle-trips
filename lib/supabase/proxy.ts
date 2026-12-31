import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Refreshes the Supabase auth cookie on every request. Called from the
 * project's proxy.ts (this Next.js version renamed middleware.js to
 * proxy.js; the Supabase cookie-refresh pattern is otherwise unchanged). */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Sign-in is optional: without keys there's no session to refresh, and
  // guest mode has to keep working.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return response;

  const supabase = createServerClient(
    url,
    anonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    }
  );

  // Refreshes the session if expired — required for Server Components,
  // which can't write cookies themselves.
  await supabase.auth.getUser();

  return response;
}
