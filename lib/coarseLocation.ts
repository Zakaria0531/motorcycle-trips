/** Rounds a coordinate to 2 decimals, about 1 km. A ride often starts at
 * someone's home, and the weather is the same a kilometre away, so the
 * exact start point has no reason to leave the browser. */
export function coarseCoordinate(degrees: number): number {
  return Math.round(degrees * 100) / 100;
}
