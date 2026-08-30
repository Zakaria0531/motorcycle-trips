"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import RidesLibrary from "@/components/RidesLibrary";
import UploadZone from "@/components/UploadZone";
import { saveStoredRide, stripZipExtension, type StoredRide } from "@/lib/storage";
import { formatRideDate } from "@/lib/stats";
import type { CleanedRide } from "@/lib/types";

export default function Home() {
  const router = useRouter();

  const handleLoaded = useCallback(
    (cleaned: CleanedRide, fileName: string) => {
      const fallbackName = cleaned.metadata.deviceName
        ? `${formatRideDate(cleaned.metadata.recordingEpochMs, cleaned.metadata.recordingTimezone) ?? "Ride"} — ${cleaned.metadata.deviceName}`
        : (formatRideDate(cleaned.metadata.recordingEpochMs, cleaned.metadata.recordingTimezone) ?? "Ride");
      const stored = saveStoredRide(cleaned, stripZipExtension(fileName), fallbackName);
      router.push(`/ride/${stored.slug}`);
    },
    [router]
  );

  const handleSelectSaved = useCallback(
    (stored: StoredRide) => {
      router.push(`/ride/${stored.slug}`);
    },
    [router]
  );

  return (
    <main className="flex-1 px-4 py-10 md:py-4 sm:px-8">
      <div className="mx-auto mb-8 max-w-5xl text-center">
        <h1 className="text-2xl font-semibold text-neutral-100">Ride Replay</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Upload a Sensor Logger export to see your route, stats, and an animated replay.
        </p>
      </div>

      <UploadZone onLoaded={handleLoaded} />
      <RidesLibrary onSelect={handleSelectSaved} />
    </main>
  );
}
