// Slow blue -> pale ice -> headlight cream -> tail-light red, keyed by fraction of max
// (0..1). The 3D road's shader uses the same stops.
const STOPS: Array<{ t: number; rgb: [number, number, number] }> = [
  { t: 0, rgb: [79, 163, 189] },
  { t: 0.28, rgb: [185, 220, 226] },
  { t: 0.52, rgb: [255, 227, 179] },
  { t: 1, rgb: [255, 84, 54] },
];

// Tells overlapping routes apart on the all-rides map. Hues are spread out
// and kept light, so every line stays readable on the dark blue tiles.
const ROUTE_PALETTE = [
  "#ff5436", // tail-light red, the app's accent
  "#ffe3b3", // headlight cream
  "#62c4e0", // sky
  "#6fd0a4", // mint
  "#f7a35c", // amber
  "#c3a6ff", // violet
  "#ff9ec2", // pink
  "#d6e36a", // lime
];

/** A stable color for a given ride, keyed by a hash of its own id rather
 * than its position in whatever rides array happens to be passed in —
 * so a ride's route color never changes across reloads, regardless of
 * other rides being added, removed, or reordered elsewhere. Rides beyond
 * ROUTE_PALETTE.length simply share a color with some other ride
 * (cycling), which is expected at that point rather than an error. */
export function routeColorForId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return ROUTE_PALETTE[Math.abs(hash) % ROUTE_PALETTE.length];
}

export function colorForFraction(fraction: number): string {
  const t = Math.min(1, Math.max(0, fraction));
  for (let i = 0; i < STOPS.length - 1; i++) {
    const a = STOPS[i];
    const b = STOPS[i + 1];
    if (t >= a.t && t <= b.t) {
      const localT = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
      const r = Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * localT);
      const g = Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * localT);
      const bch = Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * localT);
      return `rgb(${r}, ${g}, ${bch})`;
    }
  }
  const last = STOPS[STOPS.length - 1].rgb;
  return `rgb(${last[0]}, ${last[1]}, ${last[2]})`;
}
