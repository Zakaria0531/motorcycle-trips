// Registers the "gestureHandling" map option (see addInitHook inside the
// plugin) before either map below constructs its L.Map instance — both
// import this module at the top of the file, so this side effect always
// runs first. Its bundled CSS is intentionally not imported; the hint
// overlay it drives is restyled from scratch in globals.css to match the
// app's dark theme instead of the plugin's own default look.
import "leaflet-gesture-handling";
import { TileLayer } from "react-leaflet";

/** Shared by every inline (non-full-screen) map: single-finger touch and
 * plain scroll-wheel pass through to the page instead of panning/zooming
 * the map, matching the two-finger/ctrl+scroll pattern used by embedded
 * Google Maps. See `app/globals.css` for the hint overlay styling. */
export const GESTURE_HANDLING_OPTIONS = {
  text: {
    touch: "Use two fingers to move the map",
    scroll: "Use ctrl + scroll to zoom the map",
    scrollMac: "Use ⌘ + scroll to zoom the map",
  },
  // Leaflet's option merge is shallow (Object.assign-like, not deep), so
  // this whole object replaces the plugin's default
  // `{ text: {}, duration: 1000 }` rather than merging into it — omitting
  // `duration` here would silently pass `undefined` to the scroll hint's
  // setTimeout, which then fires on ~the next tick instead of after 1s.
  duration: 1000,
} as const;

/** The single-ride map and the all-rides map both use the same OSM tiles
 * inverted into a dark map — kept in one place so the two never drift. */
export default function RideMapTileLayer() {
  return (
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      subdomains="abc"
      maxZoom={19}
      className="map-tiles-dark"
    />
  );
}
