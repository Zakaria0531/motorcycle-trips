"use client";

import { motion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReplay } from "@/hooks/useReplay";
import { useRideWeather } from "@/hooks/useRideWeather";
import type { AppLocale } from "@/i18n/request";
import { intlLocaleFor } from "@/lib/locale-format";
import type { InterpolatedState } from "@/lib/replay";
import { computeRideStats } from "@/lib/stats";
import type { CleanedRide, RideWeather } from "@/lib/types";
import ReplayControls from "./ReplayControls";
import RideCharts from "./RideCharts";
import RideMap, { type ColorMode, type RideMapHandle } from "./RideMap";
import StatsDashboard from "./StatsDashboard";
import WeatherCard from "./WeatherCard";

const FOLLOW_PAN_INTERVAL_MS = 300;

interface RideViewProps {
  rideId: string;
  ride: CleanedRide;
  rideLabel: string;
  weather: RideWeather | null;
  onReset: () => void;
}

export default function RideView({ rideId, ride, rideLabel, weather, onReset }: RideViewProps) {
  const t = useTranslations("rideView");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  const mapRef = useRef<RideMapHandle>(null);
  const weatherState = useRideWeather(rideId, ride, weather);
  const [colorMode, setColorMode] = useState<ColorMode>("speed");
  const [follow, setFollow] = useState(true);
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
  const stats = useMemo(() => computeRideStats(ride, intlLocale), [ride, intlLocale]);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onReset}
          className="text-xs text-neutral-500 transition hover:text-neutral-200"
        >
          {t("backToUpload")}
        </button>

        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-500">{t("colorBy")}</span>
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
              {t("speed")}
            </button>
            <button
              type="button"
              onClick={() => setColorMode("lean")}
              title={t("leanTitle")}
              className={`px-2.5 py-1 text-xs font-medium transition ${
                colorMode === "lean"
                  ? "bg-accent text-white"
                  : "bg-surface-raised text-neutral-400 hover:text-neutral-200"
              }`}
            >
              {t("lean")}
            </button>
          </div>
        </div>
      </div>

      {/* One coordinated reveal for the page's primary content, not five
          independently staggered ones — mount-triggered (this content is
          already the page's main content on load, not something scrolled
          into view later). */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="flex flex-col gap-4"
      >
        <div className="h-[420px] overflow-hidden rounded-lg border border-border-subtle sm:h-[480px]">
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

        <StatsDashboard stats={stats} sourceLabel={rideLabel} deviceName={ride.metadata.deviceName} />

        <WeatherCard state={weatherState} />

        <RideCharts points={ride.points} metadata={ride.metadata} />
      </motion.div>
    </div>
  );
}
