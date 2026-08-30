"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReplay } from "@/hooks/useReplay";
import type { InterpolatedState } from "@/lib/replay";
import { saveStoredRide } from "@/lib/storage";
import { computeRideStats, formatRideDate } from "@/lib/stats";
import type { CleanedRide } from "@/lib/types";
import ReplayControls from "./ReplayControls";
import RideCharts from "./RideCharts";
import RideMap, { type ColorMode, type RideMapHandle } from "./RideMap";
import StatsDashboard from "./StatsDashboard";

const FOLLOW_PAN_INTERVAL_MS = 300;

interface RideViewProps {
  ride: CleanedRide;
  rideLabel: string;
  fileName: string | null;
  onReset: () => void;
  onSaved?: () => void;
  alreadySaved?: boolean;
}

export default function RideView({
  ride,
  rideLabel,
  fileName,
  onReset,
  onSaved,
  alreadySaved,
}: RideViewProps) {
  const mapRef = useRef<RideMapHandle>(null);
  const [colorMode, setColorMode] = useState<ColorMode>("speed");
  const [follow, setFollow] = useState(true);
  const [saved, setSaved] = useState(!!alreadySaved);
  const followRef = useRef(follow);
  const lastPanMsRef = useRef(0);

  useEffect(() => {
    followRef.current = follow;
  }, [follow]);

  const handleFrame = useCallback((state: InterpolatedState) => {
    mapRef.current?.setMarker(state.lat, state.lon, state.bearing, state.rollSmooth);
    if (followRef.current) {
      const now = performance.now();
      if (now - lastPanMsRef.current >= FOLLOW_PAN_INTERVAL_MS) {
        lastPanMsRef.current = now;
        mapRef.current?.panTo(state.lat, state.lon);
      }
    }
  }, []);

  // Place the marker at the ride's start whenever a ride first loads, or a
  // different saved ride is selected. Also covers the map-not-ready-yet
  // race on first mount via RideMap's onReady callback.
  const placeMarkerAtStart = useCallback(() => {
    const first = ride.points[0];
    if (first) mapRef.current?.setMarker(first.lat, first.lon, first.bearing, first.rollSmooth);
  }, [ride]);

  useEffect(() => {
    placeMarkerAtStart();
  }, [placeMarkerAtStart]);

  const replay = useReplay(ride.points, handleFrame);
  const stats = useMemo(() => computeRideStats(ride), [ride]);

  const handleSave = () => {
    const fallbackName = ride.metadata.deviceName
      ? `${formatRideDate(ride.metadata.recordingEpochMs, ride.metadata.recordingTimezone) ?? "Ride"} — ${ride.metadata.deviceName}`
      : (formatRideDate(ride.metadata.recordingEpochMs, ride.metadata.recordingTimezone) ?? "Ride");
    saveStoredRide(ride, fileName, fallbackName);
    setSaved(true);
    onSaved?.();
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onReset}
          className="text-xs text-neutral-500 transition hover:text-neutral-200"
        >
          &larr; Upload another ride
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={saved}
            className="rounded-lg border border-border-subtle bg-surface-raised px-2.5 py-1 text-xs font-medium text-neutral-300 transition hover:text-neutral-100 disabled:cursor-default disabled:opacity-50"
          >
            {saved ? "Saved" : "Save ride"}
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-neutral-500">Color by</span>
            <div className="flex overflow-hidden rounded-lg border border-border-subtle">
              <button
                type="button"
                onClick={() => setColorMode("speed")}
                className={`px-2.5 py-1 text-xs font-medium transition ${
                  colorMode === "speed"
                    ? "bg-accent text-white"
                    : "bg-surface-raised text-neutral-400 hover:text-neutral-200"
                }`}
              >
                Speed
              </button>
              <button
                type="button"
                onClick={() => setColorMode("lean")}
                title="Lean angle is approximate: it assumes the phone was mounted rigidly and level on the bike."
                className={`px-2.5 py-1 text-xs font-medium transition ${
                  colorMode === "lean"
                    ? "bg-accent text-white"
                    : "bg-surface-raised text-neutral-400 hover:text-neutral-200"
                }`}
              >
                Lean ⓘ
              </button>
            </div>
          </div>
        </div>
      </div>

      <StatsDashboard stats={stats} sourceLabel={rideLabel} deviceName={ride.metadata.deviceName} />

      <div className="h-[420px] overflow-hidden rounded-xl border border-border-subtle sm:h-[480px]">
        <RideMap ref={mapRef} points={ride.points} colorMode={colorMode} onReady={placeMarkerAtStart} />
      </div>

      <ReplayControls
        playing={replay.playing}
        onToggle={replay.toggle}
        playheadTime={replay.playheadTime}
        startT={replay.startT}
        endT={replay.endT}
        durationSec={replay.durationSec}
        elapsedSec={replay.elapsedSec}
        onSeek={replay.seek}
        speedMultiplier={replay.speedMultiplier}
        onSpeedChange={replay.setSpeedMultiplier}
        current={replay.current}
        follow={follow}
        onToggleFollow={() => setFollow((f) => !f)}
      />

      <RideCharts points={ride.points} metadata={ride.metadata} />
    </div>
  );
}
