import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

export const SUPPORTED_LOCALES = ["en", "nl"] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: AppLocale = "en";
export const LOCALE_COOKIE = "locale";

export function resolveLocale(raw: string | undefined): AppLocale {
  return raw === "nl" ? "nl" : DEFAULT_LOCALE;
}

// Cookie-based locale, not URL-segment based — this app's routes (/,
// /ride/[slug], /map, etc.) never gain a locale prefix. No proxy/middleware
// is involved; the cookie is just read directly on every request.
export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const locale = resolveLocale(cookieStore.get(LOCALE_COOKIE)?.value);

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
