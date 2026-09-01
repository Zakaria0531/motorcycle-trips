"use client";

import { useTranslations } from "next-intl";
import { PLAYBACK_SPEEDS, type PlaybackSpeed } from "@/hooks/useReplay";
import type { InterpolatedState } from "@/lib/replay";

interface ReplayControlsProps {
  playing: boolean;
  onToggle: () => void;
  playheadTime: number;
  startT: number;
  endT: number;
  durationSec: number;
  elapsedSec: number;
  onSeek: (t: number) => void;
  speedMultiplier: PlaybackSpeed;
  onSpeedChange: (s: PlaybackSpeed) => void;
  current: InterpolatedState | null;
  follow: boolean;
  onToggleFollow: () => void;
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  }
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function ReplayControls({
  playing,
  onToggle,
  startT,
  endT,
  durationSec,
  elapsedSec,
  onSeek,
  speedMultiplier,
  onSpeedChange,
  current,
  follow,
  onToggleFollow,
}: ReplayControlsProps) {
  const t = useTranslations("replayControls");
  const tUnits = useTranslations("units");
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface p-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggle}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white transition hover:brightness-110 active:brightness-95"
          aria-label={playing ? t("pause") : t("play")}
        >
          {playing ? (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <rect x="5" y="4" width="5" height="16" rx="1" />
              <rect x="14" y="4" width="5" height="16" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <path d="M7 4.5v15l13-7.5z" />
            </svg>
          )}
        </button>

        <input
          type="range"
          className="scrub-bar flex-1"
          min={startT}
          max={endT}
          step={0.01}
          value={Math.min(Math.max(startT + elapsedSec, startT), endT)}
          onChange={(e) => onSeek(Number(e.target.value))}
        />

        <span className="w-24 shrink-0 text-right font-mono text-xs text-neutral-400">
          {formatClock(elapsedSec)} / {formatClock(durationSec)}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-500">{t("speed")}</span>
          <div className="flex overflow-hidden rounded-lg border border-border-subtle">
            {PLAYBACK_SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSpeedChange(s)}
                className={`px-2.5 py-1 text-xs font-medium transition ${
                  s === speedMultiplier
                    ? "bg-accent text-white"
                    : "bg-surface-raised text-neutral-400 hover:text-neutral-200"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleFollow}
            className={`ml-2 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              follow
                ? "border-accent bg-accent/15 text-accent"
                : "border-border-subtle bg-surface-raised text-neutral-400 hover:text-neutral-200"
            }`}
          >
            {follow ? t("followOn") : t("followOff")}
          </button>
        </div>

        <div className="flex items-center gap-4 font-mono text-xs text-neutral-300">
          <span>
            <span className="text-neutral-500">{t("currentSpeed")} </span>
            {current ? current.speedKmh.toFixed(0) : "0"} {tUnits("kmh")}
          </span>
          <span>
            <span className="text-neutral-500">{t("currentLean")} </span>
            {current ? current.rollSmooth.toFixed(0) : "0"}&deg;
          </span>
        </div>
      </div>
    </div>
  );
}
