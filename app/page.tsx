"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import RidesLibrary from "@/components/RidesLibrary";
import UploadZone from "@/components/UploadZone";
import { formatRideLabel } from "@/lib/stats";
import { getStoredRideLabel, stripZipExtension, type StoredRide } from "@/lib/storage";
import type { CleanedRide } from "@/lib/types";

const RideView = dynamic(() => import("@/components/RideView"), {
  ssr: false,
  loading: () => (
    <div className="mx-auto max-w-5xl py-24 text-center text-sm text-neutral-500">
      Loading map…
    </div>
  ),
});

export default function Home() {
  const [ride, setRide] = useState<CleanedRide | null>(null);
  const [rideLabel, setRideLabel] = useState<string>("Ride");
  // The raw, extension-stripped filename (or null) — kept separate from the
  // display label above so a fresh upload can still be persisted with just
  // its bare filename, not the already-date-prefixed display string.
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);
  const [rideFromLibrary, setRideFromLibrary] = useState(false);
  const [libraryRefreshKey, setLibraryRefreshKey] = useState(0);

  const handleLoaded = useCallback((cleaned: CleanedRide, fileName: string) => {
    const stripped = stripZipExtension(fileName);
    setRideFromLibrary(false);
    setRide(cleaned);
    setSourceFileName(stripped);
    setRideLabel(
      formatRideLabel(cleaned.metadata.recordingEpochMs, cleaned.metadata.recordingTimezone, stripped)
    );
  }, []);

  const handleSelectSaved = useCallback((stored: StoredRide) => {
    setRideFromLibrary(true);
    setRide(stored.ride);
    setSourceFileName(stored.fileName);
    setRideLabel(getStoredRideLabel(stored));
  }, []);

  const handleReset = useCallback(() => setRide(null), []);

  return (
    <main className="flex-1 px-4 py-10 sm:px-8">
      <div className="mx-auto mb-8 max-w-5xl text-center">
        <h1 className="text-2xl font-semibold text-neutral-100">Ride Replay</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Upload a Sensor Logger export to see your route, stats, and an animated replay.
        </p>
      </div>

      {ride ? (
        <RideView
          ride={ride}
          rideLabel={rideLabel}
          fileName={sourceFileName}
          onReset={handleReset}
          alreadySaved={rideFromLibrary}
          onSaved={() => setLibraryRefreshKey((k) => k + 1)}
        />
      ) : (
        <>
          <UploadZone onLoaded={handleLoaded} />
          <RidesLibrary key={libraryRefreshKey} onSelect={handleSelectSaved} />
        </>
      )}
    </main>
  );
}
