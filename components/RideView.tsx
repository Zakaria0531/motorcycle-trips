"use client";

import { ArrowLeft, Upload } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LeanGauge from "@/components/LeanGauge";
import ReplayDock from "@/components/ReplayDock";
import Reveal from "@/components/Reveal";
import RideCanvas from "@/components/scene/RideCanvas";
import Segmented from "@/components/Segmented";
import { useReplay } from "@/hooks/useReplay";
import { useRideWeather } from "@/hooks/useRideWeather";
import type { AppLocale } from "@/i18n/request";
import { intlLocaleFor } from "@/lib/locale-format";
import { interpolateAt, type InterpolatedState } from "@/lib/replay";
import type { SceneFrame } from "@/lib/scene/RideScene";
import type { RidePath } from "@/lib/scene/ridePath";
import { CAMERAS, type CameraName } from "@/lib/scene/shots";
import { computeRideStats } from "@/lib/stats";
import type { CleanedRide, RideWeather } from "@/lib/types";
import RideCharts from "./RideCharts";
import type { ColorMode, RideMapHandle } from "./RideMap";
import RideMap from "./RideMap";
import RideSummary from "./RideSummary";
import VectorRideMap from "./VectorRideMap";

const AUTOPLAY_DELAY_MS = 1400;

interface RideViewProps {
  rideId: string;
  ride: CleanedRide;
  rideLabel: string;
  weather: RideWeather | null;
  demo?: boolean;
}

export default function RideView({ rideId, ride, rideLabel, weather, demo = false }: RideViewProps) {
  const t = useTranslations("rideView");
  const tControls = useTranslations("replayControls");
  const tUnits = useTranslations("units");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  const mapRef = useRef<RideMapHandle>(null);
  const chartsRef = useRef<HTMLDivElement>(null);
  const weatherState = useRideWeather(rideId, ride, weather);
  const [view, setView] = useState<"3d" | "map">("3d");
  const [has3d, setHas3d] = useState(true);
  // TRIAL: add ?map=old to the address to compare with the current map.
  const [vectorMap, setVectorMap] = useState(
    () => new URLSearchParams(window.location.search).get("map") !== "old"
  );
  const [camera, setCamera] = useState<CameraName>("chase");
  const [colorMode, setColorMode] = useState<ColorMode>("speed");
  const [follow, setFollow] = useState(true);
  const followRef = useRef(follow);
  const { points } = ride;
  // The exact playhead, for the scene and the map marker. React state only
  // follows at a reduced rate.
  const timeRef = useRef(points[0]?.t ?? 0);

  useEffect(() => {
    followRef.current = follow;
  }, [follow]);

  const showPlayhead = useCallback(
    (time: number) => {
      const start = points[0]?.t ?? 0;
      const span = (points[points.length - 1]?.t ?? 0) - start;
      chartsRef.current?.style.setProperty("--playhead", String(span > 0 ? (time - start) / span : 0));
    },
    [points]
  );

  const handleFrame = useCallback(
    (state: InterpolatedState) => {
      timeRef.current = state.t;
      showPlayhead(state.t);
      mapRef.current?.setMarker(state.lat, state.lon, state.bearing, state.rollSmooth);
      if (followRef.current) mapRef.current?.panTo(state.lat, state.lon);
    },
    [showPlayhead]
  );

  const replay = useReplay(points, handleFrame);
  const { play, toggle, seek } = replay;
  const autoplayRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stats = useMemo(() => computeRideStats(ride, intlLocale), [ride, intlLocale]);

  useEffect(() => {
    timeRef.current = points[0]?.t ?? 0;
    showPlayhead(timeRef.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    autoplayRef.current = setTimeout(play, AUTOPLAY_DELAY_MS);
    return () => clearTimeout(autoplayRef.current);
  }, [points, play, showPlayhead]);

  // Whoever takes the controls first keeps them: no autoplay after that.
  const handleToggle = useCallback(() => {
    clearTimeout(autoplayRef.current);
    toggle();
  }, [toggle]);
  const handleSeek = useCallback(
    (time: number) => {
      clearTimeout(autoplayRef.current);
      seek(time);
    },
    [seek]
  );

  const showMapOnly = useCallback(() => {
    setHas3d(false);
    setView("map");
  }, []);

  // The map mounts when it's first shown, possibly halfway through a ride.
  const placeMarker = useCallback(() => {
    const now = interpolateAt(points, timeRef.current);
    if (now) mapRef.current?.setMarker(now.lat, now.lon, now.bearing, now.rollSmooth);
  }, [points]);

  const filmFrame = useCallback(
    (_dt: number, path: RidePath): SceneFrame => {
      const narrow = window.innerWidth < 768;
      const shot = CAMERAS[camera];
      return {
        state: path.atTime(timeRef.current),
        // Lift the bike clear of the controls along the bottom.
        shot: { ...shot, dist: shot.dist * (narrow ? 1.2 : 1), shiftY: narrow ? 0.1 : 0.07 },
      };
    },
    [camera]
  );

  const current = replay.current;
  const speed = current?.speedKmh ?? 0;
  const lean = current?.rollSmooth ?? 0;
  const flatMap = vectorMap ? (
    <VectorRideMap
      ref={mapRef}
      points={points}
      colorMode={colorMode}
      onReady={placeMarker}
      onDragAway={() => setFollow(false)}
      onUnavailable={() => setVectorMap(false)}
    />
  ) : (
    <RideMap ref={mapRef} points={points} colorMode={colorMode} onReady={placeMarker} />
  );

  return (
    <>
      <section className="relative isolate h-svh min-h-[40rem] overflow-hidden">
        <div className="absolute inset-0 -z-10">
          {view === "3d" ? (
            <RideCanvas
              points={points}
              onFrame={filmFrame}
              colorMode={colorMode}
              draggable
              cameraKey={camera}
              onUnavailable={showMapOnly}
              className="h-full w-full"
            />
          ) : (
            flatMap
          )}
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] bg-gradient-to-b from-background/80 to-transparent pb-10 pt-[calc(var(--nav-height)+0.75rem)]">
          <div className="mx-auto flex max-w-[90rem] flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 sm:px-8 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
            <div className="min-w-0 max-w-full sm:max-w-md">
              <Link href="/" className="inline-flex items-center gap-1.5 py-1 text-sm text-neutral-300 transition hover:text-white">
                <ArrowLeft size={16} />
                {t("backToUpload")}
              </Link>
              <h1 className="display-sm mt-1 line-clamp-2 text-xl text-white sm:text-2xl">{rideLabel}</h1>
            </div>
            <div className="flex flex-wrap gap-2 md:justify-end">
              {has3d && (
                <Segmented
                  label={t("viewLabel")}
                  value={view}
                  onChange={setView}
                  options={[
                    { value: "3d", label: t("view3d") },
                    { value: "map", label: t("viewMap") },
                  ]}
                />
              )}
              <Segmented
                label={t("colorBy")}
                value={colorMode}
                onChange={setColorMode}
                options={[
                  { value: "speed", label: t("speed") },
                  { value: "lean", label: t("lean"), title: t("leanTitle") },
                ]}
              />
              {view === "3d" ? (
                <Segmented
                  label={t("cameraLabel")}
                  value={camera}
                  onChange={setCamera}
                  options={[
                    { value: "chase", label: t("cameraChase") },
                    { value: "side", label: t("cameraSide") },
                    { value: "drone", label: t("cameraDrone") },
                  ]}
                />
              ) : (
                <button
                  type="button"
                  aria-pressed={follow}
                  onClick={() => setFollow((f) => !f)}
                  className={`glass h-11 rounded-[0.6rem] px-3.5 text-sm font-medium transition-colors ${follow ? "text-headlight" : "text-neutral-300 hover:text-white"}`}
                >
                  {tControls("follow")}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1000] bg-gradient-to-t from-background via-background/75 to-transparent pb-5 pt-20">
          <div className="mx-auto max-w-[90rem] px-5 sm:px-8">
            <div className="flex items-end justify-between gap-4">
              <div className="readout text-headlight">
                <span className="text-7xl leading-[0.85] sm:text-8xl lg:text-9xl">{speed.toFixed(0)}</span>
                <span className="ml-2 text-lg font-medium tracking-normal text-neutral-300">{tUnits("kmh")}</span>
              </div>
              <div className="flex items-end gap-4">
                <LeanGauge lean={lean} className="hidden w-32 sm:block lg:w-40" />
                <div className="readout text-right text-headlight">
                  <span className="text-5xl leading-[0.85] sm:text-6xl">{Math.abs(lean).toFixed(0)}°</span>
                  <span className="mt-2 block text-sm font-medium tracking-normal text-neutral-300">
                    {tControls("currentLean")}
                  </span>
                </div>
              </div>
            </div>
            <div className="pointer-events-auto mt-5">
              <ReplayDock
                points={points}
                colorMode={colorMode}
                playing={replay.playing}
                onToggle={handleToggle}
                startT={replay.startT}
                endT={replay.endT}
                durationSec={replay.durationSec}
                elapsedSec={replay.elapsedSec}
                onSeek={handleSeek}
                speedMultiplier={replay.speedMultiplier}
                onSpeedChange={replay.setSpeedMultiplier}
              />
            </div>
            <div className="mt-3 flex min-h-5 items-center justify-between gap-6 text-sm text-neutral-400">
              {view === "3d" ? (
                <span>{t("sceneNote")}</span>
              ) : (
                // The controls cover the map's own credits, which the
                // licences of the map data require.
                <span className="flex flex-wrap gap-x-3 [&_a]:pointer-events-auto [&_a]:transition [&_a:hover]:text-white">
                  {vectorMap && (
                    <>
                      <a href="https://openfreemap.org" target="_blank" rel="noopener">
                        OpenFreeMap
                      </a>
                      <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">
                        © OpenMapTiles
                      </a>
                    </>
                  )}
                  <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">
                    © OpenStreetMap contributors
                  </a>
                </span>
              )}
              <span className="hidden shrink-0 items-center gap-2.5 sm:flex">
                {colorMode === "speed" ? t("slow") : t("upright")}
                <span aria-hidden="true" className="h-1.5 w-28 rounded-full bg-[linear-gradient(90deg,#4fa3bd,#b9dce2_28%,#ffe3b3_52%,#ff5436)]" />
                {colorMode === "speed" ? t("fast") : t("leaned")}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[90rem] space-y-20 px-5 pb-24 pt-14 sm:px-8">
        {demo && (
          <Link href="/" className="btn btn-primary">
            <Upload size={18} />
            {t("demoCta")}
          </Link>
        )}
        <RideSummary stats={stats} deviceName={ride.metadata.deviceName} weather={weatherState} />
        <Reveal>
          <div ref={chartsRef}>
            <RideCharts points={points} metadata={ride.metadata} onSeek={handleSeek} />
          </div>
        </Reveal>
      </div>
    </>
  );
}
