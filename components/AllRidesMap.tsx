"use client";

import L from "leaflet";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { MapContainer, Polyline, Tooltip } from "react-leaflet";
import type { AppLocale } from "@/i18n/request";
import { routeColorForId } from "@/lib/colorScale";
import { intlLocaleFor } from "@/lib/locale-format";
import { getRideEntryLabel } from "@/lib/rideEntry";
import type { RideEntry } from "@/lib/types";
import RideMapTileLayer, { keepMouseDragAlwaysEnabled, useGestureHandlingOptions } from "./RideMapTileLayer";

interface AllRidesMapProps {
  rides: RideEntry[];
  /** Ride ids currently unchecked in the visibility list below the map —
   * their polylines simply aren't rendered, so they're never clickable
   * or hoverable, no extra handling needed for that. */
  hiddenIds: Set<string>;
}

interface Route {
  entry: RideEntry;
  positions: [number, number][];
  color: string;
  label: string;
}

export default function AllRidesMap({ rides, hiddenIds }: AllRidesMapProps) {
  const router = useRouter();
  const t = useTranslations("rideLog");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  const gestureHandlingOptions = useGestureHandlingOptions();
  const [map, setMap] = useState<L.Map | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // One full-resolution polyline per ride (not per-segment, unlike the
  // single-ride map's speed/lean gradient) — GPS fixes come out of the
  // clean/merge pipeline at ~1Hz, so even a multi-hour ride is only a few
  // thousand points, and a personal-scale library of dozens of rides is
  // well within what Leaflet's canvas renderer (preferCanvas below)
  // handles without lag. No downsampling needed.
  //
  // Built from the full `rides` list regardless of hiddenIds — this is
  // also what bounds-fitting below reads from, so toggling a ride's
  // visibility never moves the viewport, only whether its line is drawn.
  const routes = useMemo<Route[]>(
    () =>
      rides
        .filter((r) => r.ride.points.length >= 2)
        .map((r) => ({
          entry: r,
          positions: r.ride.points.map((p): [number, number] => [p.lat, p.lon]),
          color: routeColorForId(r.id),
          label: getRideEntryLabel(r, intlLocale, t("untitled")),
        })),
    [rides, intlLocale, t]
  );

  const visibleRoutes = useMemo(
    () => routes.filter((r) => !hiddenIds.has(r.entry.id)),
    [routes, hiddenIds]
  );

  // Fit to every route's combined bounds once the map exists — same
  // ref-then-effect pattern the single-ride map uses, rather than relying
  // on react-leaflet's declarative `bounds` prop.
  useEffect(() => {
    if (!map || routes.length === 0) return;
    const bounds = L.latLngBounds(routes.flatMap((r) => r.positions));
    map.fitBounds(bounds, { padding: [32, 32] });
  }, [map, routes]);

  useEffect(() => {
    if (!map) return;
    return keepMouseDragAlwaysEnabled(map);
  }, [map]);

  // Drop just the "Leaflet" link from the attribution control — the tile
  // layer's own "OpenStreetMap contributors" attribution is required by
  // OSM's data license (ODbL) and stays untouched, this only removes
  // extra branding on top of it.
  useEffect(() => {
    if (!map) return;
    map.attributionControl.setPrefix(false);
  }, [map]);

  return (
    <MapContainer
      ref={setMap}
      center={[37.7749, -122.4194]}
      zoom={11}
      className="h-full w-full"
      preferCanvas
      gestureHandling
      gestureHandlingOptions={gestureHandlingOptions}
    >
      <RideMapTileLayer />

      {visibleRoutes.map(({ entry, positions, color, label }) => {
        const isHovered = hoveredId === entry.id;
        return (
          <Polyline
            key={entry.id}
            positions={positions}
            pathOptions={{
              color,
              weight: isHovered ? 5 : 3,
              opacity: isHovered ? 1 : 0.75,
            }}
            eventHandlers={{
              click: () => router.push(`/ride/${entry.slug}`),
              mouseover: (e) => {
                setHoveredId(entry.id);
                e.target.bringToFront();
              },
              mouseout: () => setHoveredId(null),
            }}
          >
            <Tooltip sticky direction="top" opacity={0.95}>
              {label}
            </Tooltip>
          </Polyline>
        );
      })}
    </MapContainer>
  );
}
