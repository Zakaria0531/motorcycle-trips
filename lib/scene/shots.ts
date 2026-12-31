/** Rides larger than this (in scene units) are never shown whole: the
 * landscape only reaches so far, so wide shots fall back to following the
 * bike. The 2D map covers the full route for those. */
export const WIDE_SHOT_MAX_RADIUS = 330;

/** A camera position described relative to the bike, so any two shots can
 * be blended by blending their numbers. Angles are radians. */
export interface Shot {
  /** Around the bike: 0 is directly behind, positive swings to its left. */
  az: number;
  /** Above the ground plane. */
  el: number;
  dist: number;
  /** How far down the road the camera looks. */
  ahead: number;
  /** 0 follows the bike, 1 frames the whole route. */
  wide: number;
  /** How much of the bike's lean the horizon takes on. */
  roll: number;
  fov: number;
  /** Brightness of the road not yet ridden, 0 to 1. */
  ghost: number;
  /** Shifts the subject off-centre, as a fraction of the frame. Positive
   * moves it left / up. */
  shiftX: number;
  shiftY: number;
  /** Follow rate; higher is snappier. */
  ease?: number;
}

const base: Shot = {
  az: 0,
  el: 0.2,
  dist: 5,
  ahead: 6,
  wide: 0,
  roll: 0,
  fov: 50,
  ghost: 0,
  shiftX: 0,
  shiftY: 0,
};

export type CameraName = "chase" | "side" | "drone";

export const CAMERAS: Record<CameraName, Shot> = {
  chase: { ...base, el: 0.24, dist: 4.6, ahead: 7, roll: 0.35, fov: 62, ghost: 0.12 },
  side: { ...base, az: 2.25, el: 0.12, dist: 3.6, ahead: 0, fov: 46, ghost: 0.05 },
  drone: { ...base, az: 0.5, el: 0.62, dist: 74, ahead: 4, fov: 42, ghost: 0.35 },
};

export function wideShot(radius: number): Shot {
  // Too big to frame: hover high behind the bike instead.
  if (radius > WIDE_SHOT_MAX_RADIUS) return { ...CAMERAS.drone, dist: 130, el: 0.5, ghost: 0.7 };
  return { ...base, az: 0.6, el: 0.4, dist: Math.max(60, radius * 1.9), wide: 1, fov: 42, ghost: 0.8, ahead: 0 };
}

export function mixShots(a: Shot, b: Shot, f: number): Shot {
  const out = { ...a };
  for (const key of Object.keys(base) as Array<Exclude<keyof Shot, "ease">>) {
    out[key] = a[key] + (b[key] - a[key]) * f;
  }
  return out;
}
