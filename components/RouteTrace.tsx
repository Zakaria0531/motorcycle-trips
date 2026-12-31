"use client";

import { motion } from "framer-motion";
import { useMemo } from "react";
import { buildRouteThumbnail } from "@/lib/routeThumbnail";
import type { RidePoint } from "@/lib/types";

/** The flat stand-in for the 3D scene: the route, drawing itself once. */
export default function RouteTrace({ points, className = "" }: { points: RidePoint[]; className?: string }) {
  const route = useMemo(() => buildRouteThumbnail(points, 400, 40, 400), [points]);
  if (!route) return null;
  return (
    <svg viewBox="0 0 400 400" className={className} aria-hidden="true">
      <motion.polyline
        points={route.polyline}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
      />
    </svg>
  );
}
