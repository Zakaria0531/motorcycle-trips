"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/lib/locale";
import type { AppLocale } from "@/i18n/request";

const LOCALES: AppLocale[] = ["en", "nl"];

/** EN | NL two-option toggle — not a dropdown, since there are only ever
 * two choices. Setting the cookie (a Server Action) then router.refresh()
 * re-renders the current route's Server Components in place, so switching
 * language never navigates away from or loses the scroll position of
 * whatever page the user is currently on. */
export default function LanguageToggle({ className = "" }: { className?: string }) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("nav.language");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const handleSelect = (next: AppLocale) => {
    if (next === locale || pending) return;
    startTransition(async () => {
      await setLocale(next);
      router.refresh();
    });
  };

  return (
    <div
      role="group"
      aria-label={t("label")}
      className={`flex h-10 shrink-0 items-center rounded-[0.6rem] bg-white/5 p-1 ${className}`}
    >
      {LOCALES.map((code) => {
        const active = code === locale;
        return (
          <button
            key={code}
            type="button"
            onClick={() => handleSelect(code)}
            disabled={pending}
            aria-pressed={active}
            className={`h-8 rounded-md px-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
              active
                ? "bg-white/12 text-white"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            {t(code)}
          </button>
        );
      })}
    </div>
  );
}
