import { toRad } from "../geo";
import type { RidePoint } from "../types";

// Pure geometry for the 3D ride: turns GPS fixes into an evenly sampled,
// smoothed road in local scene coordinates. No three.js in here, so it can
// be unit-tested without a browser.

/** One scene unit is this many real metres. */
export const METRES_PER_UNIT = 4;

const METRES_PER_DEGREE = 111_195;
/** Fixes closer together than this are treated as standing still. */
const MIN_NODE_DISTANCE = 0.15;
const TARGET_SAMPLE_SPACING = 1.2;
/** Keeps very long rides within a sane vertex budget. */
const MAX_SAMPLES = 40_000;

export interface PathState {
  x: number;
  z: number;
  /** Unit direction of travel on the ground plane. */
  dirX: number;
  dirZ: number;
  speedKmh: number;
  lean: number;
  /** Distance along the road, in scene units. */
  s: number;
  /** Ride time, in the same domain as RidePoint.t. */
  t: number;
}

export interface RidePath {
  count: number;
  x: Float32Array;
  z: Float32Array;
  /** Cumulative distance along the road at each sample. */
  s: Float32Array;
  speed: Float32Array;
  lean: Float32Array;
  length: number;
  maxSpeed: number;
  maxLean: number;
  /** Half the diagonal of the ride's bounding box, which is centred on 0,0. */
  radius: number;
  startT: number;
  endT: number;
  atTime: (t: number) => PathState;
  atDistance: (s: number) => PathState;
}

/** Centripetal Catmull-Rom between p1 and p2. d0, d1 and d2 are the square
 * roots of the distances p0-p1, p1-p2 and p2-p3. Taking those into account
 * stops the curve from overshooting where a GPS gap meets normal fixes. */
function catmullRom(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  d0: number,
  d1: number,
  d2: number,
  u: number
): number {
  const m1 = ((p1 - p0) / d0 - (p2 - p0) / (d0 + d1) + (p2 - p1) / d1) * d1;
  const m2 = ((p2 - p1) / d1 - (p3 - p1) / (d1 + d2) + (p3 - p2) / d2) * d1;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * p1 +
    (u3 - 2 * u2 + u) * m1 +
    (3 * u2 - 2 * u3) * p2 +
    (u3 - u2) * m2
  );
}

/** Largest i with values[i] <= target, clamped to [0, length - 2]. */
function lowerIndex(values: ArrayLike<number>, target: number): number {
  let lo = 0;
  let hi = values.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (values[mid] <= target) lo = mid;
    else hi = mid - 1;
  }
  return Math.min(lo, Math.max(0, values.length - 2));
}

const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Returns null when the ride has no two distinct positions to join. */
export function buildRidePath(points: RidePoint[]): RidePath | null {
  if (points.length < 2) return null;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const p of points) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon);
    maxLon = Math.max(maxLon, p.lon);
  }
  const lat0 = (minLat + maxLat) / 2;
  const lon0 = (minLon + maxLon) / 2;
  const kx = (METRES_PER_DEGREE * Math.cos(toRad(lat0))) / METRES_PER_UNIT;
  const kz = METRES_PER_DEGREE / METRES_PER_UNIT;

  // Nodes are the distinct positions. nodeOf maps every fix to its node, so
  // a stop at the lights keeps its time without adding zero-length road.
  const nx: number[] = [];
  const nz: number[] = [];
  const nSpeed: number[] = [];
  const nLean: number[] = [];
  const nodeOf = new Int32Array(points.length);
  points.forEach((p, i) => {
    const x = (p.lon - lon0) * kx;
    const z = -(p.lat - lat0) * kz; // north is -z
    const last = nx.length - 1;
    if (last < 0 || Math.hypot(x - nx[last], z - nz[last]) >= MIN_NODE_DISTANCE) {
      nx.push(x);
      nz.push(z);
      nSpeed.push(p.speedKmh);
      nLean.push(p.rollSmooth);
    }
    nodeOf[i] = nx.length - 1;
  });
  const n = nx.length;
  if (n < 2) return null;

  let rawLength = 0;
  for (let i = 1; i < n; i++) rawLength += Math.hypot(nx[i] - nx[i - 1], nz[i] - nz[i - 1]);
  const spacing = Math.max(TARGET_SAMPLE_SPACING, rawLength / MAX_SAMPLES);

  const x: number[] = [nx[0]];
  const z: number[] = [nz[0]];
  const speed: number[] = [nSpeed[0]];
  const lean: number[] = [nLean[0]];
  const s: number[] = [0];
  const nodeS = new Float64Array(n);
  let total = 0;

  for (let i = 0; i < n - 1; i++) {
    const a = Math.max(0, i - 1);
    const d = Math.min(n - 1, i + 2);
    const gap = Math.hypot(nx[i + 1] - nx[i], nz[i + 1] - nz[i]);
    const d1 = Math.sqrt(gap);
    // The ends of the ride have no neighbour, so they borrow this distance.
    const d0 = a < i ? Math.sqrt(Math.hypot(nx[i] - nx[a], nz[i] - nz[a])) : d1;
    const d2 = d > i + 1 ? Math.sqrt(Math.hypot(nx[d] - nx[i + 1], nz[d] - nz[i + 1])) : d1;
    const steps = Math.max(1, Math.ceil(gap / spacing));
    for (let k = 1; k <= steps; k++) {
      const u = k / steps;
      const px = catmullRom(nx[a], nx[i], nx[i + 1], nx[d], d0, d1, d2, u);
      const pz = catmullRom(nz[a], nz[i], nz[i + 1], nz[d], d0, d1, d2, u);
      total += Math.hypot(px - x[x.length - 1], pz - z[z.length - 1]);
      x.push(px);
      z.push(pz);
      s.push(total);
      speed.push(mix(nSpeed[i], nSpeed[i + 1], u));
      lean.push(mix(nLean[i], nLean[i + 1], u));
    }
    nodeS[i + 1] = total;
  }

  const times = Float64Array.from(points, (p) => p.t);
  const startT = times[0];
  const endT = times[times.length - 1];
  const count = x.length;
  const xs = Float32Array.from(x);
  const zs = Float32Array.from(z);
  const ss = Float32Array.from(s);

  // Direction over a short window rather than one sample, so GPS jitter
  // doesn't make the bike twitch.
  const directionAt = (index: number): [number, number] => {
    const a = Math.max(0, index - 1);
    const b = Math.min(count - 1, index + 2);
    const dx = xs[b] - xs[a];
    const dz = zs[b] - zs[a];
    const len = Math.hypot(dx, dz) || 1;
    return [dx / len, dz / len];
  };

  /** The fix time at a given road distance (the first time it's reached). */
  const timeAtDistance = (distance: number): number => {
    let lo = 0;
    let hi = points.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (nodeS[nodeOf[mid]] >= distance) hi = mid;
      else lo = mid + 1;
    }
    if (lo === 0) return startT;
    const s0 = nodeS[nodeOf[lo - 1]];
    const s1 = nodeS[nodeOf[lo]];
    return mix(times[lo - 1], times[lo], s1 > s0 ? clamp((distance - s0) / (s1 - s0), 0, 1) : 1);
  };

  const place = (distance: number, t: number, spd?: number, ln?: number): PathState => {
    const i = lowerIndex(ss, distance);
    const seg = ss[i + 1] - ss[i];
    const f = seg > 0 ? clamp((distance - ss[i]) / seg, 0, 1) : 0;
    const [ax, az] = directionAt(i);
    const [bx, bz] = directionAt(i + 1);
    const dx = mix(ax, bx, f);
    const dz = mix(az, bz, f);
    const len = Math.hypot(dx, dz) || 1;
    return {
      x: mix(xs[i], xs[i + 1], f),
      z: mix(zs[i], zs[i + 1], f),
      dirX: dx / len,
      dirZ: dz / len,
      speedKmh: spd ?? mix(speed[i], speed[i + 1], f),
      lean: ln ?? mix(lean[i], lean[i + 1], f),
      s: distance,
      t,
    };
  };

  const atTime = (time: number): PathState => {
    const t = clamp(time, startT, endT);
    const i = lowerIndex(times, t);
    const dt = times[i + 1] - times[i];
    const f = dt > 0 ? clamp((t - times[i]) / dt, 0, 1) : 0;
    const a = points[i];
    const b = points[i + 1];
    return place(
      mix(nodeS[nodeOf[i]], nodeS[nodeOf[i + 1]], f),
      t,
      mix(a.speedKmh, b.speedKmh, f),
      mix(a.rollSmooth, b.rollSmooth, f)
    );
  };

  const atDistance = (distance: number): PathState => {
    const d = clamp(distance, 0, total);
    return place(d, timeAtDistance(d));
  };

  let maxSpeed = 1;
  let maxLean = 1;
  for (const p of points) {
    maxSpeed = Math.max(maxSpeed, p.speedKmh);
    maxLean = Math.max(maxLean, Math.abs(p.rollSmooth));
  }

  return {
    count,
    x: xs,
    z: zs,
    s: ss,
    speed: Float32Array.from(speed),
    lean: Float32Array.from(lean),
    length: total,
    maxSpeed,
    maxLean,
    radius: Math.hypot(((maxLon - minLon) / 2) * kx, ((maxLat - minLat) / 2) * kz),
    startT,
    endT,
    atTime,
    atDistance,
  };
}

// The scenery's height field. Written as plain sines so the exact same
// function runs here (road, bike, camera) and in the terrain's vertex
// shader (HEIGHT_GLSL). If one changes, the other must too: a mismatch
// shows up as the road sinking into the hills.
export function terrainHeight(x: number, z: number): number {
  return (
    7 * Math.sin(x * 0.013 + 1.3) * Math.cos(z * 0.011 - 0.4) +
    4 * Math.sin(x * 0.027 + z * 0.019) +
    1.6 * Math.cos(x * 0.052 - z * 0.041 + 2.1)
  );
}

export const HEIGHT_GLSL = /* glsl */ `
float terrainHeight(vec2 p) {
  return 7.0 * sin(p.x * 0.013 + 1.3) * cos(p.y * 0.011 - 0.4)
    + 4.0 * sin(p.x * 0.027 + p.y * 0.019)
    + 1.6 * cos(p.x * 0.052 - p.y * 0.041 + 2.1);
}
`;
