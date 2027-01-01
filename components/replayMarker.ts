/** The bike on the map: an arrow that points where the ride goes and skews
 * with the lean angle. */
export const REPLAY_ARROW_SVG = `
  <svg viewBox="0 0 24 24" width="40" height="40" style="display:block;filter:drop-shadow(0 0 7px rgba(255,84,54,.8))">
    <path d="M12 2.5 L19 20 L12 16 L5 20 Z" fill="#ff5436" stroke="#fff" stroke-width="1.4" stroke-linejoin="round" />
  </svg>
`;

export function leanTransform(leanDeg: number): string {
  return `skewX(${Math.max(-22, Math.min(22, leanDeg * 0.5))}deg)`;
}
