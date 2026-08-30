"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { interpolateAt, type InterpolatedState } from "@/lib/replay";
import type { RidePoint } from "@/lib/types";

export const PLAYBACK_SPEEDS = [1, 2, 4, 8, 16] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

// Throttle React state updates (scrub bar + text readouts) independently of
// the rAF loop itself, which always runs every frame for the map marker.
const UI_UPDATE_INTERVAL_MS = 66;

interface UseReplayResult {
  playing: boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seek: (t: number) => void;
  playheadTime: number;
  startT: number;
  endT: number;
  durationSec: number;
  elapsedSec: number;
  speedMultiplier: PlaybackSpeed;
  setSpeedMultiplier: (s: PlaybackSpeed) => void;
  current: InterpolatedState | null;
}

/**
 * Drives ride playback from real elapsed time via requestAnimationFrame.
 * Pass `onFrame` to receive every single interpolated frame (for imperative,
 * jank-free map marker updates) independent of the throttled React state
 * used for the scrub bar and text readouts.
 */
export function useReplay(
  points: RidePoint[],
  onFrame?: (state: InterpolatedState) => void
): UseReplayResult {
  const startT = points[0]?.t ?? 0;
  const endT = points[points.length - 1]?.t ?? 0;

  const [playing, setPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<PlaybackSpeed>(4);
  const [playheadTime, setPlayheadTime] = useState(startT);

  const playheadRef = useRef(startT);
  const speedRef = useRef<PlaybackSpeed>(4);
  const onFrameRef = useRef(onFrame);
  const rafRef = useRef<number | null>(null);
  const lastFrameMsRef = useRef<number | null>(null);
  const lastUiUpdateMsRef = useRef<number | null>(null);

  // Reset the playhead whenever a new ride's points array is loaded. This
  // follows React's documented "adjust state during render" pattern
  // instead of setState-in-an-effect, since it's a pure derived reset.
  const [prevPoints, setPrevPoints] = useState(points);
  if (points !== prevPoints) {
    setPrevPoints(points);
    setPlayheadTime(startT);
    setPlaying(false);
  }

  // playheadRef/lastUiUpdateMsRef only feed the rAF loop (not render output),
  // so keeping them in sync via an effect is fine here.
  useEffect(() => {
    playheadRef.current = startT;
    lastUiUpdateMsRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points]);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    speedRef.current = speedMultiplier;
  }, [speedMultiplier]);

  useEffect(() => {
    if (!playing) {
      lastFrameMsRef.current = null;
      return;
    }

    const step = (now: number) => {
      if (lastFrameMsRef.current == null) lastFrameMsRef.current = now;
      const dtMs = now - lastFrameMsRef.current;
      lastFrameMsRef.current = now;

      let next = playheadRef.current + (dtMs / 1000) * speedRef.current;
      let finished = false;
      if (next >= endT) {
        next = endT;
        finished = true;
      }
      playheadRef.current = next;

      const state = interpolateAt(points, next);
      if (state) onFrameRef.current?.(state);

      if (
        finished ||
        lastUiUpdateMsRef.current == null ||
        now - lastUiUpdateMsRef.current >= UI_UPDATE_INTERVAL_MS
      ) {
        lastUiUpdateMsRef.current = now;
        setPlayheadTime(next);
      }

      if (finished) {
        setPlaying(false);
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, endT, points]);

  const play = useCallback(() => {
    if (points.length === 0) return;
    if (playheadRef.current >= endT) {
      playheadRef.current = startT;
      setPlayheadTime(startT);
    }
    setPlaying(true);
  }, [endT, startT, points.length]);

  const pause = useCallback(() => setPlaying(false), []);

  const toggle = useCallback(() => {
    setPlaying((p) => {
      if (p) return false;
      if (playheadRef.current >= endT) {
        playheadRef.current = startT;
        setPlayheadTime(startT);
      }
      return points.length > 0;
    });
  }, [endT, startT, points.length]);

  const seek = useCallback(
    (t: number) => {
      const clamped = Math.min(endT, Math.max(startT, t));
      playheadRef.current = clamped;
      setPlayheadTime(clamped);
      const state = interpolateAt(points, clamped);
      if (state) onFrameRef.current?.(state);
    },
    [points, startT, endT]
  );

  const current = interpolateAt(points, playheadTime);

  return {
    playing,
    play,
    pause,
    toggle,
    seek,
    playheadTime,
    startT,
    endT,
    durationSec: Math.max(0, endT - startT),
    elapsedSec: Math.max(0, playheadTime - startT),
    speedMultiplier,
    setSpeedMultiplier,
    current,
  };
}
