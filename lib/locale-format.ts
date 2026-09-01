import type { AppLocale } from "@/i18n/request";

/** Maps the app's two-letter locale ("en"/"nl", from useLocale()) to the
 * region-qualified BCP 47 tag Intl.DateTimeFormat/toLocaleDateString need
 * for locale-aware date formatting — replacing the previous `undefined`
 * locale argument, which silently followed the *browser's* locale instead
 * of the app's selected language. */
export function intlLocaleFor(locale: AppLocale): string {
  return locale === "nl" ? "nl-NL" : "en-US";
}
