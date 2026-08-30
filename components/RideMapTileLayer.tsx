import { TileLayer } from "react-leaflet";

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
