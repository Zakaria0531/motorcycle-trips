import "leaflet";

// leaflet-gesture-handling ships its own .d.ts (a bare `GestureHandling`
// Handler class export) but doesn't augment Leaflet's own types with the
// map options/instance property it actually reads and sets. Doing that
// here is what lets `gestureHandling`/`gestureHandlingOptions` be passed
// as typed <MapContainer> props (MapContainerProps extends L.MapOptions).
declare module "leaflet" {
  interface GestureHandlingText {
    touch?: string;
    scroll?: string;
    scrollMac?: string;
  }

  interface GestureHandlingOptions {
    text?: GestureHandlingText;
    /** Ms the "use ctrl/cmd + scroll" hint stays visible after a plain
     * wheel event, before auto-hiding. Plugin default: 1000. */
    duration?: number;
  }

  interface MapOptions {
    /** Requires two-finger touch to pan/zoom on mobile and ctrl/cmd +
     * scroll to zoom on desktop, so a single-finger touch or a plain
     * wheel scroll passes through to the page instead of the map. */
    gestureHandling?: boolean;
    gestureHandlingOptions?: GestureHandlingOptions;
  }

  interface Map {
    gestureHandling: Handler;
  }
}
