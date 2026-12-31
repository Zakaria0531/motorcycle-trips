import { HEIGHT_GLSL } from "./ridePath";

// All custom materials output display-referred colour directly.

const SKY_GLSL = /* glsl */ `
uniform vec3 uNight;
uniform vec3 uDusk;
uniform vec3 uGlow;
uniform vec3 uSunDir;

vec3 skyColor(vec3 dir) {
  float up = clamp(dir.y, 0.0, 1.0);
  float toSun = pow(max(dot(normalize(vec3(dir.x, 0.0, dir.z) + 1e-5), uSunDir), 0.0), 2.2);
  vec3 col = mix(uDusk, uNight, pow(up, 0.55));
  col = mix(col, uGlow, toSun * exp(-up * 7.0) * 0.9);
  // Below the horizon the haze settles into the page's own background.
  return mix(col, uNight, smoothstep(0.0, -0.34, dir.y));
}

float grain(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
}
`;

const FOG_GLSL = /* glsl */ `
uniform float uFog;
vec3 applyFog(vec3 col, vec3 world) {
  vec3 ray = world - cameraPosition;
  float d = length(ray) * uFog;
  return mix(col, skyColor(ray / max(length(ray), 1e-4)), 1.0 - exp(-d * d));
}
`;

const BEAM_GLSL = /* glsl */ `
uniform vec3 uBike;
uniform vec2 uBikeDir;
float headlightBeam(vec3 world) {
  vec2 v = world.xz - uBike.xz;
  float along = dot(v, uBikeDir);
  float across = abs(v.x * uBikeDir.y - v.y * uBikeDir.x);
  float spread = across / (0.7 + max(along, 0.0) * 0.24);
  return smoothstep(0.2, 3.0, along) * exp(-along / 20.0) * exp(-spread * spread);
}
`;

const RAMP_GLSL = /* glsl */ `
uniform vec3 uSlow;
uniform vec3 uMid;
uniform vec3 uFast;
vec3 ramp(float f) {
  // Same stops as lib/colorScale.ts. The pale ice step keeps blue and
  // cream from meeting in a muddy green.
  vec3 ice = vec3(0.725, 0.863, 0.886);
  if (f < 0.28) return mix(uSlow, ice, f / 0.28);
  if (f < 0.52) return mix(ice, uMid, (f - 0.28) / 0.24);
  return mix(uMid, uFast, (f - 0.52) / 0.48);
}
`;

export const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}
`;

export const SKY_FRAGMENT = /* glsl */ `
varying vec3 vDir;
${SKY_GLSL}
void main() {
  vec3 dir = normalize(vDir);
  vec3 col = skyColor(dir);
  // A few stars, one per cell of a coarse grid on the dome.
  vec2 cell = vec2(atan(dir.z, dir.x) * 46.0, dir.y * 60.0);
  vec2 id = floor(cell);
  float seed = grain(id) + 0.5;
  vec2 offset = fract(cell) - 0.5 - 0.6 * vec2(grain(id + 7.0), grain(id + 13.0));
  float star = smoothstep(0.075, 0.0, length(offset)) * step(0.86, seed);
  col += star * smoothstep(0.08, 0.5, dir.y) * 0.65;
  gl_FragColor = vec4(col + grain(gl_FragCoord.xy) / 160.0, 1.0);
}
`;

export const TERRAIN_VERTEX = /* glsl */ `
uniform vec2 uOrigin;
varying vec3 vWorld;
varying float vRadius;
${HEIGHT_GLSL}
void main() {
  vec3 world = vec3(position.x + uOrigin.x, 0.0, position.z + uOrigin.y);
  world.y = terrainHeight(world.xz);
  vWorld = world;
  vRadius = length(position.xz);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

export const TERRAIN_FRAGMENT = /* glsl */ `
uniform vec3 uLow;
uniform vec3 uHigh;
uniform vec3 uLine;
uniform vec3 uMid;
uniform float uSize;
varying vec3 vWorld;
varying float vRadius;
${SKY_GLSL}
${FOG_GLSL}
${BEAM_GLSL}

float contour(float h) {
  float w = fwidth(h);
  float line = 1.0 - smoothstep(w * 0.6, w * 1.7, abs(fract(h - 0.5) - 0.5));
  return line * (1.0 - smoothstep(0.18, 0.6, w));
}

void main() {
  float h = vWorld.y;
  vec3 col = mix(uLow, uHigh, smoothstep(-11.0, 12.0, h));
  vec3 normal = normalize(cross(dFdy(vWorld), dFdx(vWorld)));
  normal *= sign(normal.y);
  col += uGlow * max(dot(normal, normalize(uSunDir + vec3(0.0, 0.25, 0.0))) - 0.2, 0.0) * 0.16;
  float beam = headlightBeam(vWorld);
  float lines = contour(h * 1.25) * 0.4 + contour(h * 0.25) * 0.7;
  col = mix(col, uLine, clamp(lines, 0.0, 1.0) * (0.42 + beam * 0.5));
  col += uMid * beam * 0.34;
  col = applyFog(col, vWorld);
  vec3 ray = normalize(vWorld - cameraPosition);
  col = mix(col, skyColor(ray), smoothstep(uSize * 0.3, uSize * 0.48, vRadius));
  gl_FragColor = vec4(col + grain(gl_FragCoord.xy) / 160.0, 1.0);
}
`;

const RIDE_VERTEX_HEAD = /* glsl */ `
attribute float aS;
attribute vec2 aData;
uniform float uMode;
varying float vS;
varying float vData;
varying vec3 vWorld;
`;

export const ROAD_VERTEX = /* glsl */ `
${RIDE_VERTEX_HEAD}
attribute float aSide;
attribute vec2 aOut;
uniform float uWiden;
varying float vSide;
void main() {
  vSide = aSide;
  vS = aS;
  vData = mix(aData.x, aData.y, uMode);
  // From high up a true-width road is a hairline, so it's drawn wider.
  vWorld = position + vec3(aOut.x, 0.34, aOut.y) * uWiden;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

export const ROAD_FRAGMENT = /* glsl */ `
uniform float uS;
uniform float uGhost;
uniform float uReveal;
uniform float uWiden;
varying float vS;
varying float vData;
varying float vSide;
varying vec3 vWorld;
${SKY_GLSL}
${FOG_GLSL}
${BEAM_GLSL}
${RAMP_GLSL}
void main() {
  if (vS > uReveal) discard;
  float across = abs(vSide);
  float aa = fwidth(vSide) * 1.2;
  float beam = headlightBeam(vWorld);
  vec3 col = vec3(0.115, 0.16, 0.195);
  float edge = smoothstep(0.86 - aa, 0.86, across) * (1.0 - smoothstep(0.92, 0.92 + aa, across));
  float dash = step(fract(vS / 5.0), 0.45) * (1.0 - smoothstep(0.035, 0.035 + aa, across));
  col = mix(col, uMid, (edge * 0.55 + dash * 0.7) * (0.35 + beam));
  col += uMid * beam * 0.38;

  // Behind the bike the lane lights up with the recorded value.
  vec3 data = ramp(vData);
  float ridden = 1.0 - smoothstep(uS - 1.6, uS - 0.6, vS);
  float lit = mix(uGhost, 1.0, ridden);
  float core = exp(-across * across * 60.0);
  float halo = exp(-across * across * 5.0);
  col = mix(col, data, clamp(core + min(uWiden, 1.0) * halo, 0.0, 1.0) * lit * 0.9);
  col += data * halo * lit * 0.26;
  gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
}
`;

export const CURTAIN_VERTEX = /* glsl */ `
${RIDE_VERTEX_HEAD}
attribute float aTop;
uniform float uWiden;
varying float vTop;
void main() {
  vTop = aTop;
  vS = aS;
  vData = mix(aData.x, aData.y, uMode);
  vWorld = position;
  vWorld.y += uWiden * 0.34 + aTop * (0.4 + vData * 6.5) * (1.0 + uWiden * 0.9);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

export const CURTAIN_FRAGMENT = /* glsl */ `
uniform float uS;
uniform float uGhost;
uniform float uReveal;
uniform float uFog;
varying float vS;
varying float vData;
varying float vTop;
varying vec3 vWorld;
${RAMP_GLSL}
void main() {
  if (vS > uReveal) discard;
  float ridden = 1.0 - smoothstep(uS - 4.0, uS - 0.8, vS);
  float d = length(vWorld - cameraPosition) * uFog;
  float alpha = pow(1.0 - vTop, 1.6) * 0.5 + smoothstep(0.95, 1.0, vTop) * 0.35;
  // Fade right in front of the lens so it never cuts a hard edge.
  alpha *= smoothstep(1.0, 9.0, length(vWorld - cameraPosition));
  alpha *= mix(uGhost, 0.8, ridden) * exp(-d * d);
  gl_FragColor = vec4(ramp(vData) * alpha, alpha);
}
`;

export const DUST_VERTEX = /* glsl */ `
uniform vec3 uBike;
uniform float uBox;
uniform float uPixelRatio;
varying float vAlpha;
void main() {
  // The cloud is fixed in the world and tiles around the rider, so motion
  // alone makes it stream past.
  vec3 world = mod(position - uBike, uBox) - uBox * 0.5;
  float r = length(world) / (uBox * 0.5);
  world += uBike;
  vec4 view = viewMatrix * vec4(world, 1.0);
  vAlpha = (1.0 - smoothstep(0.55, 1.0, r)) * 0.5;
  gl_PointSize = clamp(uPixelRatio * 22.0 / -view.z, 1.0, 7.0);
  gl_Position = projectionMatrix * view;
}
`;

export const DUST_FRAGMENT = /* glsl */ `
uniform vec3 uMid;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d) * vAlpha;
  gl_FragColor = vec4(uMid * a, a);
}
`;

/** The soft contact shadow under the bike. */
export const SHADOW_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const SHADOW_FRAGMENT = /* glsl */ `
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  gl_FragColor = vec4(0.02, 0.035, 0.047, 0.7 * pow(max(0.0, 1.0 - d), 1.6));
}
`;
