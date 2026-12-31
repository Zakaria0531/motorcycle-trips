"use client";

import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useRides } from "@/hooks/useRides";
import type { AppLocale } from "@/i18n/request";
import PageStatus from "@/components/PageStatus";
import { DEMO_RIDE, DEMO_SLUG } from "@/lib/demoRoute";
import { intlLocaleFor } from "@/lib/locale-format";
import { getRideEntryLabel } from "@/lib/rideEntry";
import type { RideEntry } from "@/lib/types";

function RideViewLoadingFallback() {
  const t = useTranslations("ridePage");
  return <PageStatus>{t("loadingMap")}</PageStatus>;
}

const DEMO_ENTRY: RideEntry = {
  id: DEMO_SLUG,
  slug: DEMO_SLUG,
  fileName: null,
  customName: null,
  legacyName: null,
  savedAt: 0,
  ride: DEMO_RIDE,
  weather: null,
};

const RideView = dynamic(() => import("@/components/RideView"), {
  ssr: false,
  loading: RideViewLoadingFallback,
});

// undefined = still checking (auth state or the lookup itself), null = no
// match for this slug.
type LookupState = RideEntry | null | undefined;

export default function RidePage() {
  const params = useParams<{ slug: string }>();
  const { authLoading, findRideBySlug } = useRides();
  const [entry, setEntry] = useState<LookupState>(undefined);
  const t = useTranslations("ridePage");
  const tRideLog = useTranslations("rideLog");
  const tRideView = useTranslations("rideView");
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
    if (slug === DEMO_SLUG) {
      setEntry(DEMO_ENTRY);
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
      <main className="flex-1">
        <PageStatus>{t("loading")}</PageStatus>
      </main>
    );
  }

  if (entry === null) {
    return (
      <main className="grid flex-1 place-items-center px-5 pt-[var(--nav-height)]">
        <div className="max-w-lg py-20">
          <h1 className="display text-5xl text-neutral-100 sm:text-6xl">{t("notFoundTitle")}</h1>
          <p className="mt-5 leading-relaxed text-neutral-300">
            {t("notFoundBodyPrefix")} <code>localStorage</code>{t("notFoundBodySuffix")}
          </p>
          <Link href="/" className="btn btn-primary mt-8">
            {t("backToUpload")}
          </Link>
        </div>
      </main>
    );
  }

  const demo = entry === DEMO_ENTRY;
  return (
    <main className="flex-1">
      <RideView
        rideId={entry.id}
        ride={entry.ride}
        rideLabel={demo ? tRideView("demoLabel") : getRideEntryLabel(entry, intlLocale, tRideLog("untitled"))}
        weather={entry.weather}
        demo={demo}
      />
    </main>
  );
}
