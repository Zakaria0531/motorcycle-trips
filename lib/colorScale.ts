// Blue -> green -> yellow -> red gradient, keyed by fraction of max (0..1).
const STOPS: Array<{ t: number; rgb: [number, number, number] }> = [
  { t: 0, rgb: [59, 130, 246] }, // blue-500
  { t: 0.35, rgb: [34, 197, 94] }, // green-500
  { t: 0.65, rgb: [234, 179, 8] }, // yellow-500
  { t: 1, rgb: [239, 68, 68] }, // red-500
];

// A categorical palette for telling overlapping routes apart on the
// all-rides map. A same-hue/opacity-only approach (the previous version
// of this palette) stops being distinguishable past 2-3 overlapping
// routes, so this instead rotates hue around the wheel in 30deg steps —
// deliberately skipping the yellow-green/green arc (~40-150deg), which
// read as neon/generic against this dark, warm-accented theme in an
// earlier version of this palette. Every color shares the same
// saturation/lightness "recipe" (~78% saturation, ~54% lightness) so the
// set reads as jewel-tone variations of one palette rather than a
// rainbow, and orange (index 0) is the literal accent hex, not an
// approximation, so it stays a first-class, unmodified member.
const ROUTE_PALETTE = [
  "#f97316", // orange — the app's accent, exact hex
  "hsl(350deg 78% 54%)", // red
  "hsl(320deg 78% 54%)", // magenta
  "hsl(290deg 78% 54%)", // purple
  "hsl(260deg 78% 54%)", // violet
  "hsl(230deg 78% 54%)", // blue
  "hsl(200deg 78% 54%)", // sky blue
  "hsl(170deg 78% 54%)", // teal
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
