"use client";

import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useState } from "react";
import RideVisibilityList from "@/components/RideVisibilityList";
import { useRides } from "@/hooks/useRides";

function MapLoadingFallback() {
  const t = useTranslations("map");
  return (
    <div className="flex h-full items-center justify-center font-mono text-sm text-neutral-500">
      {t("loading")}
    </div>
  );
}

const AllRidesMap = dynamic(() => import("@/components/AllRidesMap"), {
  ssr: false,
  loading: MapLoadingFallback,
});

export default function MapPage() {
  const { rides, ridesLoading } = useRides();
  const t = useTranslations("map");
  // Empty = nothing hidden = every ride visible, which is the default.
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());

  const toggleRide = useCallback((id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  if (ridesLoading) {
    return (
      <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
        <div className="mx-auto max-w-5xl py-24 text-center font-mono text-sm text-neutral-500">
          {t("loading")}
        </div>
      </main>
    );
  }

  if (rides.length === 0) {
    return (
      <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
        <div className="mx-auto max-w-md py-24 text-center">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-neutral-100">
            {t("emptyTitle")}
          </h1>
          <p className="mt-2 text-sm text-neutral-500">{t("emptySubtext")}</p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-lg border border-border-subtle bg-surface-raised px-4 py-2 text-sm font-medium text-neutral-200 transition hover:text-white"
          >
            {t("uploadLink")}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-100 sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-neutral-400">{t("subtitle")}</p>

        <div className="mt-6 h-[70vh] min-h-[420px] overflow-hidden rounded-lg border border-border-subtle">
          <AllRidesMap rides={rides} hiddenIds={hiddenIds} />
        </div>

        <div className="mt-10 border-t border-border-subtle pt-8">
          <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
            {t("ridesShown")}
          </h2>
          <div className="mt-3">
            <RideVisibilityList rides={rides} hiddenIds={hiddenIds} onToggle={toggleRide} />
          </div>
        </div>
      </div>
    </main>
  );
}
