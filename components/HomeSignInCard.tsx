"use client";

import { useTranslations } from "next-intl";
import GoogleIcon from "@/components/GoogleIcon";
import { useRides } from "@/hooks/useRides";

/** A gentle, dismissable-by-ignoring nudge for signed-out visitors — the
 * app is fully usable without it (rides just stay in localStorage), so
 * this sits as a calm card among the page's other cards rather than a
 * blocking banner. Hidden entirely once signed in (see the page's own
 * `!authLoading && !user` gate) and while auth is still resolving, so it
 * never flashes on for a visitor who turns out to already be signed in. */
export default function HomeSignInCard() {
  const { signInWithGoogle } = useRides();
  const t = useTranslations("home.signIn");

  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5">
      <p className="text-sm leading-relaxed text-neutral-400">{t("message")}</p>
      <button
        type="button"
        onClick={signInWithGoogle}
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:brightness-110 active:brightness-95"
      >
        <GoogleIcon size={16} />
        {t("button")}
      </button>
    </div>
  );
}
