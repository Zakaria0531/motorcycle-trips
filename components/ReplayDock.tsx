"use client";

import { Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useMemo } from "react";
import Segmented from "@/components/Segmented";
import { PLAYBACK_SPEEDS, type PlaybackSpeed } from "@/hooks/useReplay";
import { buildSpeedProfile } from "@/lib/speedProfile";
import type { RidePoint } from "@/lib/types";

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = (s % 60).toString().padStart(2, "0");
  return h > 0 ? `${h}:${m.toString().padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

interface ReplayDockProps {
  points: RidePoint[];
  colorMode: "speed" | "lean";
  playing: boolean;
  onToggle: () => void;
  startT: number;
  endT: number;
  durationSec: number;
  elapsedSec: number;
  onSeek: (t: number) => void;
  speedMultiplier: PlaybackSpeed;
  onSpeedChange: (s: PlaybackSpeed) => void;
}

/** Play, scrub and playback speed. The scrub bar is the ride's own speed
 * (or lean) silhouette, so you can aim for the fast bits. */
export default function ReplayDock({
  points,
  colorMode,
  playing,
  onToggle,
  startT,
  endT,
  durationSec,
  elapsedSec,
  onSeek,
  speedMultiplier,
  onSpeedChange,
}: ReplayDockProps) {
  const t = useTranslations("replayControls");
  const id = useId();
  const profile = useMemo(() => buildSpeedProfile(points, colorMode), [points, colorMode]);
  const played = durationSec > 0 ? Math.min(1, elapsedSec / durationSec) : 0;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 sm:flex-nowrap">
      <button
        type="button"
        onClick={onToggle}
        aria-label={playing ? t("pause") : t("play")}
        className="btn btn-primary !h-14 !w-14 shrink-0 !rounded-full !p-0"
      >
        {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" className="translate-x-0.5" />}
      </button>

      <div className="group relative h-14 min-w-0 flex-1 rounded-md focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-headlight">
        {profile && (
          <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <defs>
              <linearGradient id={`${id}-ramp`}>
                {profile.stops.map((stop) => (
                  <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
                ))}
              </linearGradient>
              <clipPath id={`${id}-played`}>
                <rect width={played * 1000} height={100} />
              </clipPath>
            </defs>
            <path d={profile.area} fill={`url(#${id}-ramp)`} opacity={0.24} className="transition-opacity group-hover:opacity-40" />
            <path d={profile.area} fill={`url(#${id}-ramp)`} clipPath={`url(#${id}-played)`} />
          </svg>
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-[3px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_12px_rgb(255_255_255/0.7)]"
          style={{ left: `${played * 100}%` }}
        />
        <input
          type="range"
          aria-label={t("scrub")}
          aria-valuetext={`${formatClock(elapsedSec)} / ${formatClock(durationSec)}`}
          className="absolute inset-0 h-full w-full cursor-pointer touch-pan-y opacity-0"
          min={startT}
          max={endT}
          step={0.01}
          value={Math.min(Math.max(startT + elapsedSec, startT), endT)}
          onChange={(e) => onSeek(Number(e.target.value))}
        />
      </div>

      <div className="flex w-full items-center justify-between gap-4 sm:w-auto">
        <span className="text-sm text-neutral-300">
          <span className="font-semibold text-white">{formatClock(elapsedSec)}</span> / {formatClock(durationSec)}
        </span>
        <Segmented
          label={t("speed")}
          value={speedMultiplier}
          onChange={onSpeedChange}
          options={PLAYBACK_SPEEDS.map((s) => ({ value: s, label: `${s}×` }))}
        />
      </div>
    </div>
  );
}
