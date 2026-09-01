"use server";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, type AppLocale } from "@/i18n/request";

// One year — this is a standing preference, not a session-scoped value.
const LOCALE_COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 365;

/** Sets the locale cookie read by i18n/request.ts. The client calls this
 * then `router.refresh()` — that re-renders the current route's Server
 * Components (root layout included) in place, so switching language never
 * navigates away from or scrolls the page the user is currently on. */
export async function setLocale(locale: AppLocale): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE, locale, {
    maxAge: LOCALE_COOKIE_MAX_AGE_SEC,
    path: "/",
    sameSite: "lax",
  });
}
