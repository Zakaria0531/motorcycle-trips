"use client";

import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useRides } from "@/hooks/useRides";
import type { AppLocale } from "@/i18n/request";
import { intlLocaleFor } from "@/lib/locale-format";
import { getRideEntryLabel } from "@/lib/rideEntry";
import type { RideEntry } from "@/lib/types";

function RideViewLoadingFallback() {
  const t = useTranslations("ridePage");
  return (
    <div className="mx-auto max-w-5xl py-24 text-center font-mono text-sm text-neutral-500">
      {t("loadingMap")}
    </div>
  );
}

const RideView = dynamic(() => import("@/components/RideView"), {
  ssr: false,
  loading: RideViewLoadingFallback,
});

// undefined = still checking (auth state or the lookup itself), null = no
// match for this slug.
type LookupState = RideEntry | null | undefined;

export default function RidePage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { authLoading, findRideBySlug } = useRides();
  const [entry, setEntry] = useState<LookupState>(undefined);
  const t = useTranslations("ridePage");
  const tRideLog = useTranslations("rideLog");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);

  // Waits for auth state to resolve first — otherwise a signed-in user's
  // ride would briefly (and incorrectly) look up against localStorage
  // before their session loads.
  useEffect(() => {
    if (authLoading) return;
    const slug = params?.slug;
    if (typeof slug !== "string") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEntry(null);
      return;
    }
    let active = true;
    findRideBySlug(slug).then((found) => {
      if (active) setEntry(found);
    });
    return () => {
      active = false;
    };
  }, [authLoading, params, findRideBySlug]);

  if (entry === undefined) {
    return (
      <main className="flex-1 px-4 pb-10 sm:px-8">
        <div className="mx-auto max-w-5xl py-24 text-center font-mono text-sm text-neutral-500">
          {t("loading")}
        </div>
      </main>
    );
  }

  if (entry === null) {
    return (
      <main className="flex-1 px-4 pb-10 sm:px-8">
        <div className="mx-auto max-w-md py-24 text-center">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-neutral-100">
            {t("notFoundTitle")}
          </h1>
          <p className="mt-2 text-sm text-neutral-500">
            {t("notFoundBodyPrefix")} <code className="font-mono">localStorage</code>
            {t("notFoundBodySuffix")}
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-lg border border-border-subtle bg-surface-raised px-4 py-2 text-sm font-medium text-neutral-200 transition hover:text-white"
          >
            {t("backToUpload")}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 py-10 sm:px-8">
      <RideView
        rideId={entry.id}
        ride={entry.ride}
        rideLabel={getRideEntryLabel(entry, intlLocale, tRideLog("untitled"))}
        weather={entry.weather}
        onReset={() => router.push("/")}
      />
    </main>
  );
}
