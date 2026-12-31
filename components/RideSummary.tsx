"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Droplets, Wind } from "lucide-react";
import { useTranslations } from "next-intl";
import CountUp from "@/components/CountUp";
import WeatherCredit from "@/components/WeatherCredit";
import LeanGauge from "@/components/LeanGauge";
import Reveal from "@/components/Reveal";
import StatTile from "@/components/StatTile";
import type { WeatherState } from "@/hooks/useRideWeather";
import { formatDuration } from "@/lib/stats";
import type { RideStats } from "@/lib/types";
import { DEFAULT_WEATHER_ICON, WEATHER_ICONS } from "@/lib/weatherIcons";

function Weather({ state }: { state: WeatherState }) {
  const { status, weather } = state;
  const t = useTranslations("weather");
  if (status === "loading" || status !== "ready" || !weather) {
    return (
      <div className="border-t border-border-subtle pt-4 text-sm text-neutral-400">
        {t("label")}
        <p className="mt-2 text-neutral-500">{status === "loading" ? t("loading") : t("unavailable")}</p>
      </div>
    );
  }

  // Labels are looked up from the cached weather code, so an old ride still
  // reads in the current language.
  const code = weather.weatherCode;
  const label = code != null && t.has(`codes.${code}`) ? t(`codes.${code}`) : t("codes.unknown");
  const Icon = (code != null && WEATHER_ICONS[code]) || DEFAULT_WEATHER_ICON;
  return (
    <div className="border-t border-border-subtle pt-4">
      <div className="flex items-start justify-between text-sm text-neutral-400">
        {t("label")}
        <Icon size={26} strokeWidth={1.75} className="text-headlight" />
      </div>
      <div className="readout text-3xl text-neutral-100">
        {weather.temperature != null ? Math.round(weather.temperature) : "—"}
        <span className="ml-1 text-[0.5em] font-medium text-neutral-400">°C</span>
        <span className="ml-3 text-base font-medium tracking-normal text-neutral-300">{label}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-neutral-400">
        <span className="flex items-center gap-1.5">
          <Wind size={15} />
          {t("wind", { value: weather.windSpeed != null ? Math.round(weather.windSpeed) : "—" })}
        </span>
        <span className="flex items-center gap-1.5">
          <Droplets size={15} />
          {t("precip", { value: weather.precipitation != null ? weather.precipitation.toFixed(1) : "—" })}
        </span>
      </div>
      <WeatherCredit className="mt-3 inline-block" />
    </div>
  );
}

interface RideSummaryProps {
  stats: RideStats;
  deviceName: string | null;
  weather: WeatherState;
}

export default function RideSummary({ stats, deviceName, weather }: RideSummaryProps) {
  const t = useTranslations("statsDashboard");
  const tUnits = useTranslations("units");
  const reduce = useReducedMotion();
  const degrees = (v: number) => `${v.toFixed(0)}°`;

  return (
    <div className="space-y-14">
      <Reveal>
        {(stats.rideDate || deviceName) && (
          <p className="mb-6 text-neutral-400">
            {stats.rideDate}
            {stats.rideDate && deviceName && <br />}
            {deviceName && t("recordedOn", { deviceName })}
          </p>
        )}
        <div className="grid gap-x-8 gap-y-10 sm:grid-cols-3">
          <StatTile size="lg" label={t("distance")} value={stats.distanceKm} format={(v) => v.toFixed(2)} unit="km" />
          <StatTile size="lg" label={t("duration")} value={stats.durationSec} format={formatDuration} />
          <StatTile size="lg" label={t("maxSpeed")} value={stats.maxSpeedKmh} format={(v) => v.toFixed(0)} unit={tUnits("kmh")} />
        </div>
      </Reveal>

      <Reveal>
        <div className="grid gap-x-8 gap-y-12 lg:grid-cols-[1.15fr_1fr]">
          <div className="rounded-2xl bg-surface p-6 sm:p-8">
            <div className="grid grid-cols-2 items-end gap-x-4 gap-y-6 sm:grid-cols-[auto_1fr_auto]">
              <div>
                <CountUp value={stats.maxLeanLeftDeg} format={degrees} className="readout text-5xl text-slow sm:text-6xl" />
                <p className="mt-1.5 text-sm text-neutral-300">{t("maxLeanLeft")}</p>
              </div>
              <LeanGauge
                maxLeft={stats.maxLeanLeftDeg}
                maxRight={stats.maxLeanRightDeg}
                className="order-first col-span-2 mx-auto w-full max-w-72 sm:order-none sm:col-span-1"
              />
              <div className="text-right">
                <CountUp value={stats.maxLeanRightDeg} format={degrees} className="readout text-5xl text-accent sm:text-6xl" />
                <p className="mt-1.5 text-sm text-neutral-300">{t("maxLeanRight")}</p>
              </div>
            </div>
            <p className="mt-6 max-w-[60ch] text-sm leading-relaxed text-neutral-400">{t("leanCaveat")}</p>
          </div>

          <div className="grid content-start gap-x-8 gap-y-9 sm:grid-cols-2">
            <StatTile label={t("avgMovingSpeed")} value={stats.avgMovingSpeedKmh} format={(v) => v.toFixed(0)} unit={tUnits("kmh")} />
            <div className="border-t border-border-subtle pt-4">
              <p className="text-sm text-neutral-400">{t("timeStopped")}</p>
              <p className="readout mt-2 text-3xl text-neutral-100">
                <CountUp value={stats.pctTimeStopped} format={(v) => v.toFixed(0)} />
                <span className="ml-1 text-[0.45em] font-medium text-neutral-400">%</span>
              </p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-raised">
                <motion.div
                  className="h-full origin-left rounded-full bg-accent"
                  style={{ width: `${stats.pctTimeStopped}%` }}
                  initial={{ scaleX: reduce ? 1 : 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            </div>
            <StatTile label={t("maxPeakAccel")} value={stats.maxPeakAccel} format={(v) => v.toFixed(1)} unit="m/s²" note={t("peakAccelNote")} />
            <Weather state={weather} />
          </div>
        </div>
      </Reveal>
    </div>
  );
}
