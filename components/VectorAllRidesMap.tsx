"use client";

import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AppLocale } from "@/i18n/request";
import { intlLocaleFor } from "@/lib/locale-format";
import { LAYER_ABOVE_RIDE } from "@/lib/mapStyle";
import { getRideEntryLabel } from "@/lib/rideEntry";
import { rideLines, routeBounds } from "@/lib/rideRoute";
import type { RideEntry } from "@/lib/types";
import { canDrawVectorMap, createVectorMap, hitArea, loadMapLibre } from "@/lib/vectorMap";

interface VectorAllRidesMapProps {
  rides: RideEntry[];
  /** Rides unchecked in the list: not drawn, so not clickable either. */
  hiddenIds: Set<string>;
  activeId: string | null;
  onActiveChange: (id: string | null) => void;
  /** This browser can't draw the map. */
  onUnavailable: () => void;
}

const LAYERS = ["rides", "ride-active"];

export default function VectorAllRidesMap({
  rides,
  hiddenIds,
  activeId,
  onActiveChange,
  onUnavailable,
}: VectorAllRidesMapProps) {
  const router = useRouter();
  const t = useTranslations("map");
  const tRideLog = useTranslations("rideLog");
  const locale = useLocale() as AppLocale;
  const containerRef = useRef<HTMLDivElement>(null);
  // Set once the ride layers exist.
  const [map, setMap] = useState<MapLibreMap | null>(null);
  // Where the map fills the screen there's no page to scroll past it, so
  // plain wheel zoom and one-finger panning are what you'd expect.
  const [fillsScreen] = useState(() => window.matchMedia("(min-width: 1024px)").matches);

  const lines = useMemo(
    () => rideLines(rides, (r) => getRideEntryLabel(r, intlLocaleFor(locale), tRideLog("untitled"))),
    [rides, locale, tRideLog]
  );
  // Hiding a ride doesn't move the map, so this looks at all of them.
  const view = useMemo(() => {
    const bounds = routeBounds(rides.filter((r) => r.ride.points.length >= 2).flatMap((r) => r.ride.points));
    const padding = fillsScreen
      ? { top: 110, bottom: 48, left: 440, right: 48 }
      : { top: 100, bottom: 48, left: 32, right: 48 };
    return bounds && { bounds, options: { padding, maxZoom: 17 } };
  }, [rides, fillsScreen]);

  const latest = useRef({ view, router, onActiveChange, onUnavailable });
  useEffect(() => {
    latest.current = { view, router, onActiveChange, onUnavailable };
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!canDrawVectorMap()) {
      latest.current.onUnavailable();
      return;
    }

    let cancelled = false;
    let created: MapLibreMap | null = null;

    loadMapLibre()
      .then((gl) => {
        if (cancelled) return;
        const { view: first } = latest.current;
        const next = createVectorMap(gl, locale, t, {
          container,
          ...(first && { bounds: first.bounds, fitBoundsOptions: first.options }),
          cooperativeGestures: !fillsScreen,
          attributionControl: { compact: false },
        });
        created = next;
        next.addControl(new gl.NavigationControl({ showCompass: false }), "bottom-right");

        const tooltip = new gl.Popup({
          className: "ride-tooltip",
          closeButton: false,
          closeOnClick: false,
          maxWidth: "20rem",
          offset: 10,
        });

        next.once("style.load", () => {
          next.addSource("rides", {
            type: "geojson",
            // Keeps a short ride visible from far away.
            tolerance: 0.05,
            data: { type: "FeatureCollection", features: [] },
          });
          const layout = { "line-cap": "round", "line-join": "round" } as const;
          next.addLayer(
            {
              id: "rides",
              type: "line",
              source: "rides",
              layout,
              paint: { "line-color": ["get", "color"], "line-width": 4 },
            },
            LAYER_ABOVE_RIDE
          );
          // The ride under the pointer, on top of the others.
          next.addLayer(
            {
              id: "ride-active",
              type: "line",
              source: "rides",
              layout,
              filter: ["==", ["get", "id"], ""],
              paint: { "line-color": ["get", "color"], "line-width": 7 },
            },
            LAYER_ABOVE_RIDE
          );

          const rideAt = (point: { x: number; y: number }) =>
            next.queryRenderedFeatures(hitArea(point), { layers: LAYERS })[0]?.properties;

          let hovered: string | null = null;
          const hover = (id: string | null) => {
            if (id === hovered) return;
            hovered = id;
            next.getCanvas().style.cursor = id ? "pointer" : "";
            latest.current.onActiveChange(id);
          };
          next.on("mousemove", (e) => {
            const ride = rideAt(e.point);
            hover(ride ? String(ride.id) : null);
            if (ride) tooltip.setLngLat(e.lngLat).setText(String(ride.label)).addTo(next);
            else tooltip.remove();
          });
          next.on("mouseout", () => {
            hover(null);
            tooltip.remove();
          });
          next.on("click", (e) => {
            const ride = rideAt(e.point);
            if (ride) latest.current.router.push(`/ride/${ride.slug}`);
          });

          setMap(next);
        });
      })
      .catch((error) => {
        if (cancelled) return;
        console.warn("Vector map unavailable:", error);
        latest.current.onUnavailable();
      });

    return () => {
      cancelled = true;
      setMap(null);
      created?.remove();
    };
  }, [locale, t, fillsScreen]);

  useEffect(() => {
    map?.getSource<GeoJSONSource>("rides")?.setData(lines);
  }, [map, lines]);

  useEffect(() => {
    if (map && view) map.fitBounds(view.bounds, { ...view.options, animate: false });
  }, [map, view]);

  useEffect(() => {
    if (!map?.getLayer("rides")) return;
    // A ride hidden while the pointer is still on it must not keep the
    // others dimmed.
    const active = activeId !== null && !hiddenIds.has(activeId) ? activeId : "";
    map.setFilter("rides", ["!", ["in", ["get", "id"], ["literal", [...hiddenIds]]]]);
    map.setPaintProperty("rides", "line-opacity", active ? 0.3 : 0.85);
    map.setFilter("ride-active", ["==", ["get", "id"], active]);
  }, [map, hiddenIds, activeId]);

  return <div ref={containerRef} className="h-full w-full" />;
}
