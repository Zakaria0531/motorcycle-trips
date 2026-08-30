import { buildRouteThumbnail } from "@/lib/routeThumbnail";
import type { RidePoint } from "@/lib/types";

interface RouteThumbnailProps {
  points: RidePoint[];
  size?: number;
}

/** A tiny sparkline of a ride's actual route shape — the same "ride as a
 * line" idea as the hero preview and the full ride map, just at list
 * scale. Start/end dots reuse the map's own green/red convention. */
export default function RouteThumbnail({ points, size = 56 }: RouteThumbnailProps) {
  const route = buildRouteThumbnail(points, size, 6);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      className="shrink-0 rounded-md border border-border-subtle bg-surface-raised"
      aria-hidden="true"
    >
      {route && (
        <>
          <polyline
            points={route.polyline}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx={route.start.x} cy={route.start.y} r={1.75} fill="var(--signal)" />
          <circle cx={route.end.x} cy={route.end.y} r={1.75} fill="var(--redline)" />
        </>
      )}
    </svg>
  );
}
