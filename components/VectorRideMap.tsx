"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MapLibreMap, Marker, Popup } from "maplibre-gl";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { formatClock } from "@/components/ReplayDock";
import { LAYER_ABOVE_RIDE, rideMapStyle } from "@/lib/mapStyle";
import { followShare, ROUTE_TOLERANCE, routeBounds, routeSegments } from "@/lib/rideRoute";
import type { RidePoint } from "@/lib/types";
import { leanTransform, REPLAY_ARROW_SVG } from "./replayMarker";
import type { ColorMode, RideMapHandle } from "./RideMap";

interface VectorRideMapProps {
  ref: Ref<RideMapHandle>;
  points: RidePoint[];
  colorMode: ColorMode;
  onReady: () => void;
  /** Someone dragged the map away from the bike. */
  onDragAway: () => void;
  /** This browser can't draw the map (no WebGL 2). */
  onUnavailable: () => void;
}

function canDraw(): boolean {
  const gl = document.createElement("canvas").getContext("webgl2");
  // Browsers allow only a handful of these at a time.
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return gl !== null;
}

export default function VectorRideMap({
  ref,
  points,
  colorMode,
  onReady,
  onDragAway,
  onUnavailable,
}: VectorRideMapProps) {
  const t = useTranslations("map");
  const tUnits = useTranslations("units");
  const locale = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<{ marker: Marker; lean: HTMLElement } | null>(null);
  const followRef = useRef<{ target: [number, number] | null; frame: number; held: boolean }>({
    target: null,
    frame: 0,
    held: false,
  });
  // Set once the route layers exist.
  const [map, setMap] = useState<MapLibreMap | null>(null);

  const callbacks = useRef({ onReady, onDragAway, onUnavailable });
  useEffect(() => {
    callbacks.current = { onReady, onDragAway, onUnavailable };
  });

  useEffect(() => {
    const container = containerRef.current;
    const bounds = routeBounds(points);
    if (!container || !bounds) return;
    if (!canDraw()) {
      callbacks.current.onUnavailable();
      return;
    }

    let cancelled = false;
    let created: MapLibreMap | null = null;
    const follow = followRef.current;
    const gestures = new AbortController();

    import("maplibre-gl").then((gl) => {
      if (cancelled) return;
      // MapLibre looks for this next to its own file, which bundling moves.
      gl.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

      const next = new gl.Map({
        container,
        style: rideMapStyle(locale),
        bounds,
        // Room for the controls laid over the top and bottom of the map.
        fitBoundsOptions: { padding: { top: 150, bottom: 230, left: 32, right: 32 }, maxZoom: 17 },
        // The page shows the credits itself, where the controls don't cover them.
        attributionControl: false,
        cooperativeGestures: true,
        dragRotate: false,
        touchPitch: false,
        locale: {
          "CooperativeGesturesHandler.WindowsHelpText": t("gestureScroll"),
          "CooperativeGesturesHandler.MacHelpText": t("gestureScrollMac"),
          "CooperativeGesturesHandler.MobileHelpText": t("gestureTouch"),
        },
      });
      created = next;
      mapRef.current = next;
      next.touchZoomRotate.disableRotation();
      next.keyboard.disableRotation();

      const element = document.createElement("div");
      element.style.cssText = "width:40px;height:40px;pointer-events:none;visibility:hidden";
      const lean = document.createElement("div");
      lean.innerHTML = REPLAY_ARROW_SVG;
      element.append(lean);
      const marker = new gl.Marker({ element, rotationAlignment: "map", subpixelPositioning: true })
        .setLngLat([points[0].lon, points[0].lat])
        .addTo(next);
      markerRef.current = { marker, lean };
      callbacks.current.onReady();

      // Moving the camera ends whatever gesture is going on, so the map waits
      // while someone holds it.
      const signal = gestures.signal;
      container.addEventListener("pointerdown", () => (follow.held = true), { signal });
      for (const end of ["pointerup", "pointercancel"] as const) {
        window.addEventListener(end, () => (follow.held = false), { signal });
      }

      const letGo = () => {
        follow.target = null;
        callbacks.current.onDragAway();
      };
      next.on("dragstart", letGo);
      container.addEventListener(
        "keydown",
        (e) => {
          if (e.key.startsWith("Arrow") && !e.shiftKey) letGo();
        },
        { signal }
      );

      next.once("style.load", () => {
        next.addSource("route", {
          type: "geojson",
          tolerance: ROUTE_TOLERANCE,
          data: { type: "FeatureCollection", features: [] },
        });
        next.addLayer({
          id: "route-edge",
          type: "line",
          source: "route",
          layout: { "line-cap": "round" },
          paint: { "line-color": "#0d1a23", "line-width": 10, "line-opacity": 0.55 },
        }, LAYER_ABOVE_RIDE);
        next.addLayer({
          id: "route",
          type: "line",
          source: "route",
          layout: { "line-cap": "round" },
          paint: {
            "line-color": ["get", "color"],
            "line-width": ["case", ["boolean", ["feature-state", "hover"], false], 9, 5],
          },
        }, LAYER_ABOVE_RIDE);
        const first = points[0];
        const last = points[points.length - 1];
        const ends = [
          { point: first, label: t("start"), color: "#6fd0a4" },
          ...(last !== first ? [{ point: last, label: t("end"), color: "#ff5436" }] : []),
        ];
        next.addSource("route-ends", {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: ends.map(({ point, label, color }) => ({
              type: "Feature",
              properties: { label, color },
              geometry: { type: "Point", coordinates: [point.lon, point.lat] },
            })),
          },
        });
        next.addLayer({
          id: "route-ends",
          type: "circle",
          source: "route-ends",
          paint: {
            "circle-radius": 7,
            "circle-color": ["get", "color"],
            "circle-stroke-color": "#fff",
            "circle-stroke-width": 2,
          },
        });

        let popup: Popup | null = null;
        const showPopup = (at: [number, number], lines: string[]) => {
          const content = document.createElement("div");
          for (const line of lines) {
            const row = document.createElement("div");
            row.textContent = line;
            content.append(row);
          }
          popup?.remove();
          popup = new gl.Popup({ className: "ride-popup" }).setLngLat(at).setDOMContent(content).addTo(next);
        };

        // A little room around the line, so it's easy to hit.
        const hit = ({ x, y }: { x: number; y: number }) =>
          next.queryRenderedFeatures(
            [
              [x - 6, y - 6],
              [x + 6, y + 6],
            ],
            { layers: ["route-ends", "route"] }
          )[0];

        next.on("click", (e) => {
          const feature = hit(e.point);
          if (!feature) return;
          if (feature.layer.id === "route-ends") {
            const { lng, lat } = e.lngLat;
            showPopup([lng, lat], [String(feature.properties.label)]);
            return;
          }
          const p = points[Number(feature.properties.index)];
          showPopup(
            [p.lon, p.lat],
            [
              `${t("speed")}: ${p.speedKmh.toFixed(1)} ${tUnits("kmh")}`,
              `${t("lean")}: ${p.rollSmooth.toFixed(1)}°`,
              `${t("elapsed")}: ${formatClock(p.t - first.t)}`,
            ]
          );
        });

        let hovered: string | number | undefined;
        const hover = (id: string | number | undefined) => {
          if (id === hovered) return;
          if (hovered !== undefined) next.setFeatureState({ source: "route", id: hovered }, { hover: false });
          if (id !== undefined) next.setFeatureState({ source: "route", id }, { hover: true });
          hovered = id;
        };
        next.on("mousemove", (e) => {
          const feature = hit(e.point);
          next.getCanvas().style.cursor = feature ? "pointer" : "";
          hover(feature?.layer.id === "route" ? feature.id : undefined);
        });
        next.on("mouseout", () => hover(undefined));

        setMap(next);
      });
    }).catch((error) => {
      if (cancelled) return;
      console.warn("Vector map unavailable:", error);
      callbacks.current.onUnavailable();
    });

    return () => {
      cancelled = true;
      gestures.abort();
      follow.held = false;
      cancelAnimationFrame(follow.frame);
      follow.frame = 0;
      follow.target = null;
      markerRef.current = null;
      mapRef.current = null;
      setMap(null);
      created?.remove();
    };
  }, [points, locale, t, tUnits]);

  useEffect(() => {
    map?.getSource<GeoJSONSource>("route")?.setData(routeSegments(points, colorMode));
  }, [map, points, colorMode]);

  useImperativeHandle(ref, () => {
    const follow = followRef.current;
    let last = 0;
    const step = (now: number) => {
      follow.frame = 0;
      const current = mapRef.current;
      if (!current || !follow.target) return;
      // Moving the camera would cut off a zoom that's still going.
      if (!follow.held && !current.isZooming()) {
        const at = current.project(follow.target);
        const { clientWidth, clientHeight } = current.getContainer();
        const [dx, dy] = [at.x - clientWidth / 2, at.y - clientHeight / 2];
        if (Math.hypot(dx, dy) < 0.1) {
          follow.target = null;
          return;
        }
        const share = followShare(now - last);
        current.jumpTo({
          center: current.unproject([clientWidth / 2 + dx * share, clientHeight / 2 + dy * share]),
        });
      }
      last = now;
      follow.frame = requestAnimationFrame(step);
    };

    return {
      setMarker(lat, lon, bearingDeg, leanDeg) {
        if (!markerRef.current) return;
        const { marker, lean } = markerRef.current;
        marker.setLngLat([lon, lat]).setRotation(bearingDeg);
        marker.getElement().style.visibility = "visible";
        lean.style.transform = leanTransform(leanDeg);
      },
      panTo(lat, lon) {
        if (follow.held) return;
        follow.target = [lon, lat];
        if (follow.frame) return;
        last = performance.now();
        follow.frame = requestAnimationFrame(step);
      },
    };
  }, []);

  return <div ref={containerRef} className="h-full w-full" />;
}
