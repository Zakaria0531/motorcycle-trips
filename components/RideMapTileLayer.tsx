// Registers the "gestureHandling" map option (see addInitHook inside the
// plugin) before either map below constructs its L.Map instance — both
// import this module at the top of the file, so this side effect always
// runs first. Its bundled CSS is intentionally not imported; the hint
// overlay it drives is restyled from scratch in globals.css to match the
// app's dark theme instead of the plugin's own default look.
import "leaflet-gesture-handling";
import type L from "leaflet";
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

/** leaflet-gesture-handling only re-enables `dragging` reactively on the
 * map's synthetic 'mouseover' event (see `_handleMouseOver` in the
 * plugin's source), relayed through Leaflet's own hover-delegation
 * (`_findEventTargets`). In testing that turned out unreliable — it
 * fired for some cursor positions/timings and not others — leaving
 * `dragging` disabled for most real click-and-drag attempts, even
 * though the plugin was only ever meant to gate wheel-zoom (Ctrl/Cmd
 * required) and touch-pan (two fingers required); mouse drag never
 * conflicts with page scroll and should never be gated at all. The
 * plugin has no option to exclude `dragging` from its enable/disable
 * cycle (`_disableInteractions`/`_enableInteractions` hardcode all
 * three of dragging/scrollWheelZoom/tap together), so this bypasses it
 * for mouse input specifically instead: `mousemove` (not
 * 'mouseover'/'mouseenter') fires continuously and reliably ahead of
 * any 'mousedown' as the user positions the cursor to start a drag,
 * without depending on the hover boundary-crossing semantics that made
 * the plugin's own trigger flaky. Scroll-wheel and touch gating are
 * untouched — this only ever calls `.enable()`, never `.disable()`. */
export function keepMouseDragAlwaysEnabled(map: L.Map): () => void {
  const container = map.getContainer();
  const enableForMouse = () => {
    if (!map.dragging.enabled()) map.dragging.enable();
  };
  container.addEventListener("mousemove", enableForMouse);
  return () => container.removeEventListener("mousemove", enableForMouse);
}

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
