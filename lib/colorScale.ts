// Blue -> green -> yellow -> red gradient, keyed by fraction of max (0..1).
const STOPS: Array<{ t: number; rgb: [number, number, number] }> = [
  { t: 0, rgb: [59, 130, 246] }, // blue-500
  { t: 0.35, rgb: [34, 197, 94] }, // green-500
  { t: 0.65, rgb: [234, 179, 8] }, // yellow-500
  { t: 1, rgb: [239, 68, 68] }, // red-500
];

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
