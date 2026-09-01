import type { User } from "@supabase/supabase-js";

/** Best available human-readable name for a signed-in user: a custom
 * override set on the /account page takes priority (stored as
 * `user_metadata.display_name` — see updateDisplayName in
 * hooks/useRides.tsx), falling back to Google's OAuth-provided name,
 * then email. Shared by the nav, toasts, and the account page so all
 * three agree on what "the user's name" currently is.
 *
 * `fallback` is a plain lib function, not a component — it can't call
 * useTranslations itself, so callers pass the already-translated
 * "your account" string (see toasts.yourAccount in the message files). */
export function displayNameForUser(user: User, fallback: string): string {
  return (
    user.user_metadata.display_name ??
    user.user_metadata.full_name ??
    user.user_metadata.name ??
    user.email ??
    fallback
  );
}
