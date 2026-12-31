"use client";

import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import NoRides from "@/components/NoRides";
import PageStatus from "@/components/PageStatus";
import RideVisibilityList from "@/components/RideVisibilityList";
import { useRides } from "@/hooks/useRides";

function MapLoadingFallback() {
  const t = useTranslations("map");
  return <div className="grid h-full place-items-center text-neutral-400">{t("loading")}</div>;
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
  // The ride under the pointer, on the map or in the list: both light up.
  const [activeId, setActiveId] = useState<string | null>(null);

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
      <main className="flex-1">
        <PageStatus>{t("loading")}</PageStatus>
      </main>
    );
  }

  if (rides.length === 0) {
    return (
      <main className="flex-1 overflow-x-clip">
        <div className="mx-auto max-w-[90rem] px-5 sm:px-8">
          <NoRides title={t("emptyTitle")} body={t("emptySubtext")} action={t("uploadLink")} />
        </div>
      </main>
    );
  }

  // Wide screens: the map is the page, with the list floating on it. Narrow
  // ones: the map on top, the list below.
  return (
    <main className="flex-1 lg:relative lg:h-svh lg:min-h-[36rem] lg:flex-none">
      <div className="isolate h-[72svh] lg:absolute lg:inset-0 lg:h-auto">
        <AllRidesMap rides={rides} hiddenIds={hiddenIds} activeId={activeId} onActiveChange={setActiveId} />
      </div>
      <div className="lg:glass flex flex-col px-5 pb-16 pt-8 sm:px-8 lg:absolute lg:bottom-6 lg:left-8 lg:top-[calc(var(--nav-height)+1rem)] lg:w-[23rem] lg:rounded-2xl lg:p-6">
        <h1 className="display text-6xl text-neutral-100">{t("title")}</h1>
        <p className="mt-3 text-neutral-300">{t("subtitle")}</p>
        <h2 className="mt-6 font-semibold text-neutral-200">{t("ridesShown")}</h2>
        <div className="mt-2 min-h-0 flex-1 lg:-mx-3 lg:overflow-y-auto">
          <RideVisibilityList
            rides={rides}
            hiddenIds={hiddenIds}
            onToggle={toggleRide}
            activeId={activeId}
            onActiveChange={setActiveId}
          />
        </div>
      </div>
    </main>
  );
}
