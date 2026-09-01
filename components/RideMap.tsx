"use client";

import L from "leaflet";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { CircleMarker, MapContainer, Polyline, Popup } from "react-leaflet";
import { colorForFraction } from "@/lib/colorScale";
import type { RidePoint } from "@/lib/types";
import RideMapTileLayer, { keepMouseDragAlwaysEnabled, useGestureHandlingOptions } from "./RideMapTileLayer";

export type ColorMode = "speed" | "lean";

export interface RideMapHandle {
  setMarker: (lat: number, lon: number, bearingDeg: number, leanDeg: number) => void;
  hideMarker: () => void;
  panTo: (lat: number, lon: number) => void;
  fitToRoute: () => void;
}

interface RideMapProps {
  points: RidePoint[];
  colorMode: ColorMode;
  onReady?: () => void;
  /** Disables all user interaction (drag/scroll/zoom/click-to-popup) and
   * hides the zoom control — used only by the homepage hero's decorative,
   * always-fitted preview. Defaults to true, the ride-detail page's
   * normal interactive behavior, which this prop leaves untouched. */
  interactive?: boolean;
}

const REPLAY_ICON = L.divIcon({
  className: "",
  html: `
    <div class="ride-replay-marker__rotate">
      <div class="ride-replay-marker__lean" style="width:100%;height:100%;">
        <svg viewBox="0 0 24 24" width="28" height="28" style="filter:drop-shadow(0 1px 3px rgba(0,0,0,.7))">
          <circle cx="12" cy="12" r="11" fill="#f97316" fill-opacity="0.18" />
          <path d="M12 2.5 L19 20 L12 16 L5 20 Z" fill="#f97316" stroke="#fff7ed" stroke-width="1.2" stroke-linejoin="round" />
        </svg>
      </div>
    </div>
  `,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function RideMapImpl(
  { points, colorMode, onReady, interactive = true }: RideMapProps,
  ref: React.ForwardedRef<RideMapHandle>
) {
  const [map, setMap] = useState<L.Map | null>(null);
  const gestureHandlingOptions = useGestureHandlingOptions();
  const markerRef = useRef<L.Marker | null>(null);
  const boundsRef = useRef<L.LatLngBounds | null>(null);
  const [popupInfo, setPopupInfo] = useState<{
    lat: number;
    lon: number;
    speedKmh: number;
    lean: number;
    t: number;
  } | null>(null);

  // Create the replay marker once the map instance exists.
  useEffect(() => {
    if (!map) return;
    const marker = L.marker([0, 0], {
      icon: REPLAY_ICON,
      interactive: false,
      opacity: 0,
      zIndexOffset: 1000,
    }).addTo(map);
    markerRef.current = marker;
    onReady?.();
    return () => {
      marker.remove();
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  // Fit to the route bounds whenever a new ride is loaded.
  useEffect(() => {
    if (!map || points.length === 0) return;
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lon] as [number, number]));
    boundsRef.current = bounds;
    map.fitBounds(bounds, { padding: [32, 32] });
  }, [map, points]);

  useEffect(() => {
    if (!map || !interactive) return;
    return keepMouseDragAlwaysEnabled(map);
  }, [map, interactive]);

  // Drop just the "Leaflet" link from the attribution control — the tile
  // layer's own "OpenStreetMap contributors" attribution is required by
  // OSM's data license (ODbL) and stays untouched, this only removes
  // extra branding on top of it.
  useEffect(() => {
    if (!map) return;
    map.attributionControl.setPrefix(false);
  }, [map]);

  useImperativeHandle(
    ref,
    () => ({
      setMarker(lat, lon, bearingDeg, leanDeg) {
        const marker = markerRef.current;
        if (!marker) return;
        marker.setLatLng([lat, lon]);
        if (marker.options.opacity !== 1) marker.setOpacity(1);
        const el = marker.getElement();
        if (!el) return;
        const rotateEl = el.querySelector<HTMLElement>(".ride-replay-marker__rotate");
        const leanEl = el.querySelector<HTMLElement>(".ride-replay-marker__lean");
        if (rotateEl) rotateEl.style.transform = `rotate(${bearingDeg}deg)`;
        if (leanEl) {
          const lean = Math.max(-22, Math.min(22, leanDeg * 0.5));
          leanEl.style.transform = `skewX(${lean}deg)`;
        }
      },
      hideMarker() {
        markerRef.current?.setOpacity(0);
      },
      panTo(lat, lon) {
        map?.panTo([lat, lon], { animate: true, duration: 0.3, noMoveStart: true });
      },
      fitToRoute() {
        if (boundsRef.current && map) {
          map.fitBounds(boundsRef.current, { padding: [32, 32] });
        }
      },
    }),
    [map]
  );

  const { maxSpeed, maxLean } = useMemo(() => {
    let ms = 0;
    let ml = 0;
    for (const p of points) {
      if (p.speedKmh > ms) ms = p.speedKmh;
      const lean = Math.abs(p.rollSmooth);
      if (lean > ml) ml = lean;
    }
    return { maxSpeed: Math.max(ms, 1), maxLean: Math.max(ml, 1) };
  }, [points]);

  const segments = useMemo(() => {
    if (points.length < 2) return [];
    return points.slice(0, -1).map((p, i) => {
      const next = points[i + 1];
      const fraction =
        colorMode === "speed" ? p.speedKmh / maxSpeed : Math.abs(p.rollSmooth) / maxLean;
      return {
        key: i,
        positions: [
          [p.lat, p.lon],
          [next.lat, next.lon],
        ] as [number, number][],
        color: colorForFraction(fraction),
        point: p,
      };
    });
  }, [points, colorMode, maxSpeed, maxLean]);

  const start = points[0];
  const end = points[points.length - 1];

  return (
    <MapContainer
      ref={setMap}
      center={[37.7749, -122.4194]}
      zoom={13}
      className="h-full w-full"
      preferCanvas
      dragging={interactive}
      scrollWheelZoom={interactive}
      touchZoom={interactive}
      doubleClickZoom={interactive}
      boxZoom={interactive}
      keyboard={interactive}
      zoomControl={interactive}
      {...(interactive ? { gestureHandling: true, gestureHandlingOptions } : {})}
    >
      <RideMapTileLayer />

      {segments.map((seg) => (
        <Polyline
          key={seg.key}
          positions={seg.positions}
          pathOptions={{ color: seg.color, weight: 4, opacity: 0.9 }}
          eventHandlers={
            interactive
              ? {
                  click: () =>
                    setPopupInfo({
                      lat: seg.point.lat,
                      lon: seg.point.lon,
                      speedKmh: seg.point.speedKmh,
                      lean: seg.point.rollSmooth,
                      t: seg.point.t,
                    }),
                  mouseover: (e) => e.target.setStyle({ weight: 7 }),
                  mouseout: (e) => e.target.setStyle({ weight: 4 }),
                }
              : undefined
          }
        />
      ))}

      {popupInfo && (
        <Popup
          position={[popupInfo.lat, popupInfo.lon]}
          eventHandlers={{ remove: () => setPopupInfo(null) }}
        >
          <div className="text-xs space-y-0.5">
            <div>Speed: {popupInfo.speedKmh.toFixed(1)} km/h</div>
            <div>Lean: {popupInfo.lean.toFixed(1)}&deg;</div>
            <div>Elapsed: {formatClock(popupInfo.t - points[0].t)}</div>
          </div>
        </Popup>
      )}

      {start && (
        <CircleMarker
          center={[start.lat, start.lon]}
          radius={7}
          pathOptions={{ color: "#fff", weight: 2, fillColor: "#22c55e", fillOpacity: 1 }}
        >
          <Popup>Start</Popup>
        </CircleMarker>
      )}
      {end && end !== start && (
        <CircleMarker
          center={[end.lat, end.lon]}
          radius={7}
          pathOptions={{ color: "#fff", weight: 2, fillColor: "#ef4444", fillOpacity: 1 }}
        >
          <Popup>End</Popup>
        </CircleMarker>
      )}
    </MapContainer>
  );
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

const RideMap = forwardRef(RideMapImpl);
export default RideMap;
