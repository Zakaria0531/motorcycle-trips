"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import RidesLibrary from "@/components/RidesLibrary";
import RouteHero from "@/components/RouteHero";
import UploadZone from "@/components/UploadZone";
import { useRides } from "@/hooks/useRides";
import { stripZipExtension } from "@/lib/storage";
import { formatRideDate } from "@/lib/stats";
import type { CleanedRide, RideEntry } from "@/lib/types";

export default function Home() {
  const router = useRouter();
  const { saveRide } = useRides();

  const handleLoaded = useCallback(
    async (cleaned: CleanedRide, fileName: string) => {
      const fallbackName = cleaned.metadata.deviceName
        ? `${formatRideDate(cleaned.metadata.recordingEpochMs, cleaned.metadata.recordingTimezone) ?? "Ride"} — ${cleaned.metadata.deviceName}`
        : (formatRideDate(cleaned.metadata.recordingEpochMs, cleaned.metadata.recordingTimezone) ?? "Ride");
      const entry = await saveRide(cleaned, stripZipExtension(fileName), fallbackName);
      router.push(`/ride/${entry.slug}`);
    },
    [router, saveRide]
  );

  const handleSelectSaved = useCallback(
    (entry: RideEntry) => {
      router.push(`/ride/${entry.slug}`);
    },
    [router]
  );

  return (
    <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
      <div className="mx-auto max-w-5xl">
        <div className="grid gap-10 md:grid-cols-[1.05fr_0.95fr] md:items-center md:gap-12">
          <div className="hero-fade-in order-2 md:order-1">
            <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight text-neutral-100 sm:text-5xl">
              Every ride, replayed as a line.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-neutral-400">
              Drop a Sensor Logger export and get a real map of the route, a
              full stats readout, and a marker that retraces the ride in sync
              with recorded speed.
            </p>
            <div className="mt-8">
              <UploadZone onLoaded={handleLoaded} />
            </div>
          </div>

          <div
            className="hero-fade-in order-1 aspect-[4/3] rounded-lg border border-border-subtle bg-surface p-4 sm:p-6 md:order-2 md:aspect-square"
            style={{ animationDelay: "0.1s" }}
          >
            <RouteHero />
          </div>
        </div>

        <div className="mt-16">
          <RidesLibrary onSelect={handleSelectSaved} />
        </div>
      </div>
    </main>
  );
}
