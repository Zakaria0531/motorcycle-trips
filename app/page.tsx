"use client";

import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import HeroRouteBackground from "@/components/HeroRouteBackground";
import HomeSignInCard from "@/components/HomeSignInCard";
import RidesLibrary from "@/components/RidesLibrary";
import UploadZone from "@/components/UploadZone";
import { useRides } from "@/hooks/useRides";
import { stripZipExtension } from "@/lib/storage";
import { formatRideDate } from "@/lib/stats";
import { intlLocaleFor } from "@/lib/locale-format";
import type { CleanedRide } from "@/lib/types";
import type { AppLocale } from "@/i18n/request";

// RouteHero renders the real RideMap component (react-leaflet), which
// calls into Leaflet at module scope (L.divIcon(...) for the replay
// marker) — that breaks under SSR the same way it would for RideView on
// /ride/[slug], which loads it the same ssr:false way.
const RouteHero = dynamic(() => import("@/components/RouteHero"), {
  ssr: false,
  loading: () => <div className="h-full w-full motion-safe:animate-pulse bg-surface-raised" />,
});

export default function Home() {
  const router = useRouter();
  const { saveRide, user, authLoading } = useRides();
  const t = useTranslations("home");
  const tStats = useTranslations("statsDashboard");
  const locale = useLocale() as AppLocale;
  const intlLocale = intlLocaleFor(locale);

  const handleLoaded = useCallback(
    async (cleaned: CleanedRide, fileName: string) => {
      const date =
        formatRideDate(
          cleaned.metadata.recordingEpochMs,
          cleaned.metadata.recordingTimezone,
          intlLocale
        ) ?? tStats("rideFallback");
      const fallbackName = cleaned.metadata.deviceName
        ? `${date} — ${cleaned.metadata.deviceName}`
        : date;
      const entry = await saveRide(cleaned, stripZipExtension(fileName), fallbackName);
      router.push(`/ride/${entry.slug}`);
    },
    [router, saveRide, intlLocale, tStats]
  );

  return (
    <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
      <div className="mx-auto max-w-5xl">
        {/* grid-cols-1 is explicit on purpose — Tailwind's grid-cols-N
            utilities set `minmax(0, 1fr)`, capping each column's minimum
            size at 0. Without it (relying on the browser's implicit
            single-column default) WebKit lets a column's content force
            the whole column — and everything stacked in it, headline
            included — wider than the viewport, overflowing the page on
            mobile Safari specifically (not reproducible in Chromium,
            which is why this slipped through untested until a real
            iPhone caught it; originally found via the RouteHero SVG
            illustration this column used to hold, before it became a
            real Leaflet map — kept as a standing defensive fix). */}
        <div className="grid grid-cols-1 gap-10 md:grid-cols-[1.05fr_0.95fr] md:items-center md:gap-12">
          <div className="hero-fade-in relative order-2 min-w-0 md:order-1">
            {/* Mobile-only: faded route line as atmospheric texture behind
                the headline, plus a soft radial darkening for contrast.
                Both sit at a negative z-index so they paint behind the
                (unpositioned, default-stacking) text below, and both are
                hidden at md: where the boxed illustration takes over. */}
            <HeroRouteBackground />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[-16px] top-[-24px] -z-[5] h-72 bg-[radial-gradient(ellipse_65%_70%_at_50%_25%,rgba(10,11,13,0.55),transparent_75%)] md:hidden"
            />

            <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight text-neutral-100 sm:text-5xl">
              {t("hero.headline")}
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-neutral-400">
              {t("hero.subtext")}
            </p>
            <div className="mt-8">
              <UploadZone onLoaded={handleLoaded} />
            </div>
          </div>

          {/* No padding here (unlike the illustration this box used to
              hold) — this is now a real map, and real maps go edge to
              edge inside their card the same way the one on
              /ride/[slug] does. pointer-events-none is the belt half of
              "non-interactive": RideMap's own interactive={false} (set
              inside RouteHero) already disables drag/scroll/zoom/click
              at the Leaflet level, this additionally blocks the
              attribution link, the one remaining real click target. */}
          <div
            className="hero-fade-in pointer-events-none order-1 hidden aspect-[4/3] w-full min-w-0 max-w-full overflow-hidden rounded-lg border border-border-subtle bg-surface md:order-2 md:block md:aspect-square"
            style={{ animationDelay: "0.1s" }}
          >
            <RouteHero />
          </div>
        </div>

        {!authLoading && !user && (
          <div className="mt-10">
            <HomeSignInCard />
          </div>
        )}

        <div className="mt-16">
          <RidesLibrary />
        </div>
      </div>
    </main>
  );
}
