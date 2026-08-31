"use client";

import { useEffect, useRef } from "react";

// A hand-drawn stand-in for a canyon road, not a real ride — this is the
// hero's demo of what an uploaded ride becomes, not a data visualization.
// Exported so HeroRouteBackground (the mobile faded backdrop) can reuse
// the identical line without duplicating the path data.
export const ROAD_PATH =
  "M20,232 C68,196 46,124 108,112 C170,100 150,172 98,192 C46,212 88,250 150,230 C212,210 188,138 252,118 C316,98 302,48 372,36";

const DRAW_IN_MS = 1600;
const LOOP_MS = 4500;

export default function RouteHero() {
  const pathRef = useRef<SVGPathElement>(null);
  const markerRef = useRef<SVGCircleElement>(null);

  // Drives the marker with getPointAtLength rather than SMIL
  // animateMotion — same imperative approach the real replay marker in
  // RideMap uses, and avoids a native-animateMotion timing glitch where
  // the marker can render at the wrong point for a frame right as the
  // animation's `begin` delay elapses.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const path = pathRef.current;
    const marker = markerRef.current;
    if (!path || !marker) return;

    const totalLength = path.getTotalLength();
    let frameId: number;
    let startMs: number | null = null;

    const tick = (nowMs: number) => {
      if (startMs === null) startMs = nowMs;
      const elapsed = nowMs - startMs - DRAW_IN_MS;
      if (elapsed >= 0) {
        const progress = (elapsed % LOOP_MS) / LOOP_MS;
        const point = path.getPointAtLength(progress * totalLength);
        marker.setAttribute("cx", point.x.toFixed(2));
        marker.setAttribute("cy", point.y.toFixed(2));
        if (marker.getAttribute("opacity") !== "1") marker.setAttribute("opacity", "1");
      }
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frameId);
  }, []);

  return (
    <svg
      viewBox="0 0 400 260"
      preserveAspectRatio="xMidYMid meet"
      className="block h-full w-full max-w-full"
      role="img"
      aria-label="An animated line tracing a winding road, previewing the ride replay feature"
    >
      {/* The road bed the GPS trace sits on. */}
      <path
        d={ROAD_PATH}
        fill="none"
        stroke="var(--border-subtle)"
        strokeWidth={13}
        strokeLinecap="round"
        opacity={0.5}
      />

      {/* The trace itself — draws in once on load. */}
      <path
        ref={pathRef}
        d={ROAD_PATH}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={2.5}
        strokeLinecap="round"
        className="route-draw"
        style={{ ["--route-length" as string]: 900 }}
      />

      <circle cx={20} cy={232} r={5} fill="var(--signal)" />
      <circle cx={372} cy={36} r={5} fill="var(--redline)" />

      {/* Hidden (opacity 0) until the rAF loop above starts positioning
          it — omitted from motion entirely under reduced motion, since
          the effect above returns early and never sets opacity to 1. */}
      <circle ref={markerRef} cx={20} cy={232} r={6} fill="var(--accent)" opacity={0} />
    </svg>
  );
}
