"use client";

import { useTranslations } from "next-intl";
import GoogleIcon from "@/components/GoogleIcon";
import { useRides } from "@/hooks/useRides";

/** An invitation, not a gate: the app works fully signed out, with rides
 * kept in localStorage. The page shows this only once it's certain nobody
 * is signed in, so it never flashes for someone who is. */
export default function HomeSignInCard() {
  const { signInWithGoogle } = useRides();
  const t = useTranslations("home.signIn");

  return (
    <section className="flex flex-col items-start gap-6 border-t border-border-subtle pt-10 md:flex-row md:items-center md:justify-between">
      <p className="max-w-[54ch] text-lg leading-relaxed text-neutral-300">{t("message")}</p>
      <button type="button" onClick={signInWithGoogle} className="btn btn-quiet shrink-0">
        <GoogleIcon size={18} />
        {t("button")}
      </button>
    </section>
  );
}
