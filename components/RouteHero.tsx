"use client";

import { useRef } from "react";
import { colorForFraction } from "@/lib/colorScale";

// A hand-drawn stand-in for a canyon road, not a real ride — this is the
// hero's demo of what an uploaded ride becomes, not a data visualization.
// Exported so HeroRouteBackground (the mobile faded backdrop) can reuse
// the identical line without duplicating the path data.
export const ROAD_PATH =
  "M20,232 C68,196 46,124 108,112 C170,100 150,172 98,192 C46,212 88,250 150,230 C212,210 188,138 252,118 C316,98 302,48 372,36";

const START_POINT = { x: 20, y: 232 };
const END_POINT = { x: 372, y: 36 };

// Same stops colorForFraction interpolates between internally — sampled
// at its own breakpoints (0/0.35/0.65/1) so these are the exact colors
// the real speed-colored ride maps use, not an approximation.
const GRADIENT_STOPS = [0, 0.35, 0.65, 1].map((t) => ({
  offset: `${t * 100}%`,
  color: colorForFraction(t),
}));

// All timing lives in CSS (see .route-draw / .hero-marker-loop /
// .hero-start-glow in globals.css) — the loop's `animation-delay`
// matches the draw-in's duration so it starts automatically right as
// the line finishes, no JS coordination between the two needed. The
// marker travels the path via `offset-path`/`offset-distance`
// (animated in CSS), not the old requestAnimationFrame +
// getPointAtLength loop: that ran an unthrottled JS callback for as
// long as the homepage stayed open, imperatively writing DOM attributes
// every frame; a CSS motion-path animation composites without any of
// that continuous JS/layout cost.
export default function RouteHero() {
  const parallaxRef = useRef<SVGGElement>(null);

  // Imperative style mutation (not React state) so hovering the hero
  // doesn't re-render on every mousemove — matches the "prefer
  // CSS/transforms over JS-driven per-frame work" performance goal.
  // Both handlers are inert automatically wherever the whole box is
  // `display: none` (the mobile layout hides this component entirely),
  // since a non-rendered element can't receive pointer events at all.
  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const group = parallaxRef.current;
    if (!group) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    const MAX_OFFSET = 10;
    group.style.transform = `translate(${(relX * 2 * MAX_OFFSET).toFixed(1)}px, ${(relY * 2 * MAX_OFFSET).toFixed(1)}px)`;
  };

  const handleMouseLeave = () => {
    const group = parallaxRef.current;
    if (group) group.style.transform = "translate(0px, 0px)";
  };

  return (
    <svg
      viewBox="0 0 400 260"
      preserveAspectRatio="xMidYMid meet"
      className="block h-full w-full max-w-full"
      role="img"
      aria-label="An animated line tracing a winding road, with a marker replaying the route on a loop"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <defs>
        <linearGradient
          id="hero-speed-gradient"
          gradientUnits="userSpaceOnUse"
          x1={START_POINT.x}
          y1={START_POINT.y}
          x2={END_POINT.x}
          y2={END_POINT.y}
        >
          {GRADIENT_STOPS.map((stop) => (
            <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
          ))}
        </linearGradient>
        <radialGradient id="hero-start-glow-fill" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--signal)" stopOpacity="0.6" />
          <stop offset="100%" stopColor="var(--signal)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Everything visual lives in one group so mouse parallax shifts
          the whole illustration as a single rigid layer. */}
      <g ref={parallaxRef} className="hero-parallax-group">
        {/* The road bed the GPS trace sits on. */}
        <path
          d={ROAD_PATH}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={13}
          strokeLinecap="round"
          opacity={0.5}
        />

        {/* Soft pulse behind the start point, loosely synced to the
            marker resting there between loops. */}
        <circle cx={START_POINT.x} cy={START_POINT.y} r={22} fill="url(#hero-start-glow-fill)" className="hero-start-glow" />

        {/* The trace itself — draws in once on load, speed-gradient
            stroke instead of a flat color. */}
        <path
          d={ROAD_PATH}
          fill="none"
          stroke="url(#hero-speed-gradient)"
          strokeWidth={2.5}
          strokeLinecap="round"
          className="route-draw hero-route-trace"
          style={{ ["--route-length" as string]: 900 }}
        />

        <circle cx={START_POINT.x} cy={START_POINT.y} r={5} fill="var(--signal)" />
        <circle cx={END_POINT.x} cy={END_POINT.y} r={5} fill="var(--redline)" />

        {/* Looping replay marker: a halo + directional arrowhead,
            mirroring the real replay marker's look (RideMap.tsx's
            REPLAY_ICON). offset-rotate: auto orients the arrow along
            the path's own tangent, so no manual bearing math is needed
            here the way the real Leaflet marker requires. */}
        <g className="hero-marker-loop" style={{ offsetPath: `path("${ROAD_PATH}")` }}>
          <circle r={10} fill="var(--accent)" fillOpacity={0.18} />
          <path d="M9,0 L-5,6 L-1,0 L-5,-6 Z" fill="var(--accent)" stroke="#fff7ed" strokeWidth={1} strokeLinejoin="round" />
        </g>
      </g>
    </svg>
  );
}
