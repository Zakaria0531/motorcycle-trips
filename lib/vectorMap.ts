import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MapLibreMap, MapOptions } from "maplibre-gl";
import { rideMapStyle } from "./mapStyle";

type MapText = "title" | "zoomIn" | "zoomOut" | "gestureScroll" | "gestureScrollMac" | "gestureTouch";

/** The vector map needs WebGL 2. Without it, the pages show the tile map. */
export function canDrawVectorMap(): boolean {
  const gl = document.createElement("canvas").getContext("webgl2");
  // Browsers allow only a handful of these at a time.
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return gl !== null;
}

/** Loads MapLibre only once a map is shown: it's a big library. */
export async function loadMapLibre() {
  const gl = await import("maplibre-gl");
  // MapLibre looks for this next to its own file, which bundling moves.
  gl.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
  return gl;
}

type MapLibre = Awaited<ReturnType<typeof loadMapLibre>>;

/** A flat, north-up map in the app's style and language. */
export function createVectorMap(
  gl: MapLibre,
  locale: string,
  text: (key: MapText) => string,
  options: Omit<MapOptions, "style" | "locale">
): MapLibreMap {
  const map = new gl.Map({
    dragRotate: false,
    touchPitch: false,
    ...options,
    style: rideMapStyle(locale),
    locale: {
      "Map.Title": text("title"),
      "NavigationControl.ZoomIn": text("zoomIn"),
      "NavigationControl.ZoomOut": text("zoomOut"),
      "CooperativeGesturesHandler.WindowsHelpText": text("gestureScroll"),
      "CooperativeGesturesHandler.MacHelpText": text("gestureScrollMac"),
      "CooperativeGesturesHandler.MobileHelpText": text("gestureTouch"),
    },
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  return map;
}

/** A little room around a point, so thin lines are easy to hit. */
export function hitArea({ x, y }: { x: number; y: number }): [[number, number], [number, number]] {
  return [
    [x - 6, y - 6],
    [x + 6, y + 6],
  ];
}
