"use client";

import { useCallback, useEffect, useRef } from "react";
import { useReplay } from "@/hooks/useReplay";
import { DEMO_RIDE } from "@/lib/demoRoute";
import type { InterpolatedState } from "@/lib/replay";
import RideMap, { type RideMapHandle } from "./RideMap";

// Pause between laps of the auto-loop below, matching the earlier
// SVG-illustration hero's "brief pause at each end" pacing.
const LOOP_PAUSE_MS = 1500;
// The real replay feature's own fastest preset (see PLAYBACK_SPEEDS in
// hooks/useReplay.ts) — the default 4x used on the ride-detail page
// would take the demo route's full ~3.5 real minutes down to ~53s per
// lap, too slow for a homepage glance; 16x keeps it under 15s while
// still being driven by the exact same time-based interpolation as a
// real replay, not an arbitrary decorative speed.
const HERO_PLAYBACK_SPEED = 16;

/** The homepage hero: the exact same map component, tile layer, and
 * replay marker used on /ride/[slug] (via RideMap + useReplay), showing
 * one fixed bundled demo route (lib/demo-ride.json) on a loop. Not an
 * illustration standing in for the real feature — this *is* the real
 * feature, non-interactive and auto-playing. The demo route never
 * depends on any visitor's own account or saved rides, so it renders
 * identically for every visitor, signed in or not. */
export default function RouteHero() {
  const mapRef = useRef<RideMapHandle>(null);

  const handleFrame = useCallback((state: InterpolatedState) => {
    mapRef.current?.setMarker(state.lat, state.lon, state.bearing, state.rollSmooth);
  }, []);

  const replay = useReplay(DEMO_RIDE.points, handleFrame);
  const { play, setSpeedMultiplier, playing, current } = replay;

  const placeMarkerAtStart = useCallback(() => {
    const first = DEMO_RIDE.points[0];
    if (first) mapRef.current?.setMarker(first.lat, first.lon, first.bearing, first.rollSmooth);
  }, []);

  useEffect(() => {
    setSpeedMultiplier(HERO_PLAYBACK_SPEED);
  }, [setSpeedMultiplier]);

  // Auto-loop: whenever playback isn't running — true on mount, and true
  // again the instant a lap finishes, since useReplay stops itself once
  // the playhead reaches the route's end — wait out the pause, then
  // start (or restart) it. prefers-reduced-motion skips this entirely,
  // leaving the marker parked at the start (placeMarkerAtStart below),
  // static rather than mid-route and frozen.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (playing) return;
    const id = setTimeout(play, LOOP_PAUSE_MS);
    return () => clearTimeout(id);
  }, [playing, play]);

  return (
    <div className="relative h-full w-full">
      <RideMap
        ref={mapRef}
        points={DEMO_RIDE.points}
        colorMode="speed"
        interactive={false}
        onReady={placeMarkerAtStart}
      />
      {/* Same "Speed X km/h · Lean Y°" reading ReplayControls shows on the
          real ride-detail page (same fields, same .toFixed(0) precision —
          replay.current is the identical throttled value that feeds
          ReplayControls there), just repositioned as a small in-map
          overlay instead of a control-bar readout. Sits above Leaflet's
          own panes (highest go to ~700) via z-[1000], matching the
          z-index Leaflet itself uses for its top-level controls — moot
          today since interactive={false} already hides those, but keeps
          this correct if that ever changes. */}
      <div className="pointer-events-none absolute left-2.5 top-2.5 z-[1000] rounded-md border border-border-subtle bg-surface-raised/90 px-2 py-1 font-mono text-[11px] text-neutral-300">
        <span className="text-neutral-500">Speed </span>
        {current ? current.speedKmh.toFixed(0) : "0"} km/h
        <span className="mx-1.5 text-neutral-600">·</span>
        <span className="text-neutral-500">Lean </span>
        {current ? current.rollSmooth.toFixed(0) : "0"}&deg;
      </div>
    </div>
  );
}
