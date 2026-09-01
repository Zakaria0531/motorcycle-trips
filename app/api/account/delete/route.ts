import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Permanently deletes the requesting user's account. Session-scoped
 * (via cookies) — never trusts a client-supplied user id. Deletes the
 * user's `rides` rows first (through the RLS-scoped session client, so
 * this can only ever touch that user's own rows), then the `auth.users`
 * row itself via the service-role admin client, which only this route
 * handler ever imports. */
export async function POST() {
  const t = await getTranslations("apiErrors");
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: t("notSignedIn") }, { status: 401 });
  }

  const { error: ridesError } = await supabase.from("rides").delete().eq("user_id", user.id);
  if (ridesError) {
    return NextResponse.json({ error: ridesError.message }, { status: 500 });
  }

  const admin = createAdminClient();
  const { error: deleteUserError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteUserError) {
    return NextResponse.json({ error: deleteUserError.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
