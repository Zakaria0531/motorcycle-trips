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
import { useTranslations } from "next-intl";
import { CircleMarker, MapContainer, Polyline, Popup } from "react-leaflet";
import { formatClock } from "@/components/ReplayDock";
import { colorForFraction } from "@/lib/colorScale";
import type { RidePoint } from "@/lib/types";
import { leanTransform, REPLAY_ARROW_SVG } from "./replayMarker";
import RideMapTileLayer, { keepMouseDragAlwaysEnabled, useGestureHandlingOptions } from "./RideMapTileLayer";

const FOLLOW_PAN_INTERVAL_MS = 300;

export type ColorMode = "speed" | "lean";

export interface RideMapHandle {
  setMarker: (lat: number, lon: number, bearingDeg: number, leanDeg: number) => void;
  /** Called every frame while the map follows the bike. */
  panTo: (lat: number, lon: number) => void;
}

interface RideMapProps {
  points: RidePoint[];
  colorMode: ColorMode;
  onReady?: () => void;
}

const REPLAY_ICON = L.divIcon({
  className: "",
  html: `
    <div class="ride-replay-marker__rotate">
      <div class="ride-replay-marker__lean" style="width:100%;height:100%;">
        ${REPLAY_ARROW_SVG}
      </div>
    </div>
  `,
  iconSize: [40, 40],
  iconAnchor: [20, 20],
});

function RideMapImpl(
  { points, colorMode, onReady }: RideMapProps,
  ref: React.ForwardedRef<RideMapHandle>
) {
  const t = useTranslations("map");
  const tUnits = useTranslations("units");
  const [map, setMap] = useState<L.Map | null>(null);
  const gestureHandlingOptions = useGestureHandlingOptions();
  const markerRef = useRef<L.Marker | null>(null);
  const lastPanMsRef = useRef(0);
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
    // Room for the controls laid over the top and bottom of the map.
    map.fitBounds(bounds, { paddingTopLeft: [32, 150], paddingBottomRight: [32, 230] });
  }, [map, points]);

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
        if (leanEl) leanEl.style.transform = leanTransform(leanDeg);
      },
      panTo(lat, lon) {
        const now = performance.now();
        if (now - lastPanMsRef.current < FOLLOW_PAN_INTERVAL_MS) return;
        lastPanMsRef.current = now;
        map?.panTo([lat, lon], { animate: true, duration: 0.3, noMoveStart: true });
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
      // Page controls cover the corners; wheel, pinch and keyboard zoom.
      zoomControl={false}
      gestureHandling
      gestureHandlingOptions={gestureHandlingOptions}
    >
      <RideMapTileLayer />

      {segments.map((seg) => (
        <Polyline
          key={seg.key}
          positions={seg.positions}
          pathOptions={{ color: seg.color, weight: 5, opacity: 0.95 }}
          eventHandlers={{
            click: () =>
              setPopupInfo({
                lat: seg.point.lat,
                lon: seg.point.lon,
                speedKmh: seg.point.speedKmh,
                lean: seg.point.rollSmooth,
                t: seg.point.t,
              }),
            mouseover: (e) => e.target.setStyle({ weight: 9 }),
            mouseout: (e) => e.target.setStyle({ weight: 5 }),
          }}
        />
      ))}

      {popupInfo && (
        <Popup
          position={[popupInfo.lat, popupInfo.lon]}
          eventHandlers={{ remove: () => setPopupInfo(null) }}
        >
          <div className="space-y-0.5 text-sm">
            <div>
              {t("speed")}: {popupInfo.speedKmh.toFixed(1)} {tUnits("kmh")}
            </div>
            <div>
              {t("lean")}: {popupInfo.lean.toFixed(1)}&deg;
            </div>
            <div>
              {t("elapsed")}: {formatClock(popupInfo.t - points[0].t)}
            </div>
          </div>
        </Popup>
      )}

      {start && (
        <CircleMarker
          center={[start.lat, start.lon]}
          radius={7}
          pathOptions={{ color: "#fff", weight: 2, fillColor: "#6fd0a4", fillOpacity: 1 }}
        >
          <Popup>{t("start")}</Popup>
        </CircleMarker>
      )}
      {end && end !== start && (
        <CircleMarker
          center={[end.lat, end.lon]}
          radius={7}
          pathOptions={{ color: "#fff", weight: 2, fillColor: "#ff5436", fillOpacity: 1 }}
        >
          <Popup>{t("end")}</Popup>
        </CircleMarker>
      )}
    </MapContainer>
  );
}

const RideMap = forwardRef(RideMapImpl);
export default RideMap;
