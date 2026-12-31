import { useMemo } from "react";
import { buildRouteThumbnail } from "@/lib/routeThumbnail";
import type { RidePoint } from "@/lib/types";

/** A ride's route shape. Inside a `.group` (a ride's link), hovering or
 * focusing it draws a tail light along the route. */
export default function RouteThumbnail({ points, className = "" }: { points: RidePoint[]; className?: string }) {
  const route = useMemo(() => buildRouteThumbnail(points, 200, 20, 160), [points]);
  if (!route) return <span className={className} />;
  const line = {
    points: route.polyline,
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <polyline {...line} stroke="var(--border-subtle)" strokeWidth={9} />
      <polyline {...line} stroke="var(--headlight)" strokeWidth={2.5} />
      <polyline {...line} pathLength={1} className="route-ink" stroke="var(--accent)" strokeWidth={4} />
      <circle cx={route.end.x} cy={route.end.y} r={4.5} fill="var(--headlight)" />
    </svg>
  );
}
