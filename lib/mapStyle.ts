import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";

/** The map in the app's own "blue hour" colours. Quiet on purpose: the ride is
 * the brightest thing on it. */
const COLORS = {
  land: "#132531",
  residential: "#162b38",
  park: "#183833",
  water: "#0b3a54",
  building: "#203c4b",
  pier: "#1b3240",
  path: "#3d5d6b",
  minorRoad: "#3b5c6c",
  majorRoad: "#567d90",
  motorway: "#7ba4b7",
  railway: "#33525f",
  boundary: "#56707d",
  label: "#b9cad2",
  placeLabel: "#dde8eb",
  waterLabel: "#6fb0cc",
  halo: "#0d1a23",
};

const SOURCE = "openmaptiles";
const REGULAR = ["Noto Sans Regular"];
const BOLD = ["Noto Sans Bold"];
const ITALIC = ["Noto Sans Italic"];

const isClass = (...classes: string[]): ExpressionSpecification => [
  "in",
  ["get", "class"],
  ["literal", classes],
];

/** Line width that grows with the zoom level, the way a real road would. */
const widthAt = (...stops: [zoom: number, px: number][]): ExpressionSpecification =>
  ["interpolate", ["exponential", 1.5], ["zoom"], ...stops.flat()] as unknown as ExpressionSpecification;

/** The ride is drawn below this layer: over street names, which would hide
 * part of it, but under road numbers and place names. */
export const LAYER_ABOVE_RIDE = "road-number";

export function rideMapStyle(locale: string): StyleSpecification {
  const placeName: ExpressionSpecification = ["coalesce", ["get", `name:${locale}`], ["get", "name"]];

  const road = (
    id: string,
    classes: string[],
    color: string,
    minzoom: number,
    width: ExpressionSpecification
  ): LayerSpecification => ({
    id,
    type: "line",
    source: SOURCE,
    "source-layer": "transportation",
    minzoom,
    filter: isClass(...classes),
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": color,
      "line-width": width,
      // Tunnels stay visible, but read as being below the rest.
      "line-opacity": ["match", ["get", "brunnel"], "tunnel", 0.4, 1],
    },
  });

  const place = (
    id: string,
    classes: string[],
    size: ExpressionSpecification,
    zooms: { minzoom?: number; maxzoom?: number },
    font = REGULAR
  ): LayerSpecification => ({
    id,
    type: "symbol",
    source: SOURCE,
    "source-layer": "place",
    ...zooms,
    filter: isClass(...classes),
    layout: {
      "text-field": placeName,
      "text-font": font,
      "text-size": size,
      "text-max-width": 8,
      "symbol-sort-key": ["coalesce", ["get", "rank"], 99],
    },
    paint: {
      "text-color": COLORS.placeLabel,
      "text-halo-color": COLORS.halo,
      "text-halo-width": 1.4,
    },
  });

  return {
    version: 8,
    sources: { [SOURCE]: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    layers: [
      { id: "land", type: "background", paint: { "background-color": COLORS.land } },
      {
        id: "residential",
        type: "fill",
        source: SOURCE,
        "source-layer": "landuse",
        filter: isClass("residential", "suburb", "neighbourhood"),
        paint: { "fill-color": COLORS.residential },
      },
      {
        id: "green",
        type: "fill",
        source: SOURCE,
        "source-layer": "landcover",
        filter: isClass("wood", "grass"),
        paint: { "fill-color": COLORS.park, "fill-opacity": 0.45 },
      },
      {
        id: "park",
        type: "fill",
        source: SOURCE,
        "source-layer": "park",
        paint: { "fill-color": COLORS.park, "fill-opacity": 0.3 },
      },
      {
        id: "water",
        type: "fill",
        source: SOURCE,
        "source-layer": "water",
        filter: ["!=", ["get", "brunnel"], "tunnel"],
        paint: { "fill-color": COLORS.water },
      },
      {
        id: "waterway",
        type: "line",
        source: SOURCE,
        "source-layer": "waterway",
        minzoom: 9,
        filter: ["!=", ["get", "brunnel"], "tunnel"],
        paint: { "line-color": COLORS.water, "line-width": widthAt([9, 0.6], [14, 2], [20, 10]) },
      },
      {
        id: "pier",
        type: "fill",
        source: SOURCE,
        "source-layer": "transportation",
        filter: ["all", ["==", ["geometry-type"], "Polygon"], isClass("pier")],
        paint: { "fill-color": COLORS.pier },
      },
      {
        id: "building",
        type: "fill",
        source: SOURCE,
        "source-layer": "building",
        minzoom: 13,
        paint: {
          "fill-color": COLORS.building,
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.5, 0.8],
        },
      },
      {
        id: "path",
        type: "line",
        source: SOURCE,
        "source-layer": "transportation",
        minzoom: 15,
        filter: ["all", ["==", ["geometry-type"], "LineString"], isClass("path")],
        paint: {
          "line-color": COLORS.path,
          "line-width": widthAt([15, 0.8], [20, 4]),
          "line-dasharray": [2, 1.5],
        },
      },
      {
        id: "railway",
        type: "line",
        source: SOURCE,
        "source-layer": "transportation",
        minzoom: 11,
        filter: isClass("rail", "transit"),
        paint: {
          "line-color": COLORS.railway,
          "line-width": widthAt([11, 0.6], [15, 1.6], [20, 5]),
          "line-opacity": ["match", ["get", "brunnel"], "tunnel", 0.3, 1],
        },
      },
      road("road-minor", ["minor", "service", "track"], COLORS.minorRoad, 12, widthAt([12, 0.5], [14, 1.8], [20, 20])),
      road("road-major", ["tertiary", "secondary"], COLORS.majorRoad, 9, widthAt([9, 0.5], [13, 1.8], [20, 24])),
      road("road-main", ["primary", "trunk"], COLORS.majorRoad, 7, widthAt([7, 0.6], [13, 2.6], [20, 28])),
      road("road-motorway", ["motorway"], COLORS.motorway, 5, widthAt([5, 0.6], [13, 3.2], [20, 32])),
      {
        id: "boundary",
        type: "line",
        source: SOURCE,
        "source-layer": "boundary",
        filter: ["all", ["<=", ["get", "admin_level"], 4], ["!=", ["get", "maritime"], 1]],
        paint: {
          "line-color": COLORS.boundary,
          "line-width": ["match", ["get", "admin_level"], 2, 1.4, 0.8],
          "line-dasharray": [3, 2],
          "line-opacity": 0.7,
        },
      },
      {
        id: "water-name",
        type: "symbol",
        source: SOURCE,
        "source-layer": "waterway",
        minzoom: 13,
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 400,
          "text-field": placeName,
          "text-font": ITALIC,
          "text-size": 12,
        },
        paint: { "text-color": COLORS.waterLabel, "text-halo-color": COLORS.halo, "text-halo-width": 1 },
      },
      {
        id: "lake-name",
        type: "symbol",
        source: SOURCE,
        "source-layer": "water_name",
        layout: {
          "text-field": placeName,
          "text-font": ITALIC,
          "text-size": 12,
          "text-max-width": 7,
        },
        paint: { "text-color": COLORS.waterLabel, "text-halo-color": COLORS.halo, "text-halo-width": 1 },
      },
      {
        id: "road-name",
        type: "symbol",
        source: SOURCE,
        "source-layer": "transportation_name",
        minzoom: 13,
        filter: ["!", isClass("motorway")],
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 220,
          "text-field": ["get", "name"],
          "text-font": REGULAR,
          "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10.5, 17, 14],
          "text-max-angle": 30,
        },
        paint: { "text-color": COLORS.label, "text-halo-color": COLORS.halo, "text-halo-width": 1.4 },
      },
      {
        id: LAYER_ABOVE_RIDE,
        type: "symbol",
        source: SOURCE,
        "source-layer": "transportation_name",
        minzoom: 9,
        filter: ["all", ["has", "ref"], isClass("motorway", "trunk", "primary")],
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 450,
          "text-field": ["get", "ref"],
          "text-font": BOLD,
          "text-size": 10.5,
          "text-rotation-alignment": "viewport",
        },
        paint: { "text-color": COLORS.placeLabel, "text-halo-color": COLORS.railway, "text-halo-width": 2.5 },
      },
      place("place-area", ["suburb", "quarter", "neighbourhood", "hamlet"], widthAt([12, 11], [16, 15]), {
        minzoom: 12,
        maxzoom: 16,
      }),
      place("place-village", ["village"], widthAt([9, 11], [15, 17]), { minzoom: 9, maxzoom: 16 }),
      place("place-town", ["town"], widthAt([7, 11], [14, 19]), { minzoom: 7, maxzoom: 15 }, BOLD),
      place("place-city", ["city"], widthAt([4, 12], [12, 22]), { maxzoom: 14 }, BOLD),
      place("place-country", ["country"], widthAt([2, 11], [6, 17]), { maxzoom: 7 }, BOLD),
    ],
  };
}
