import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
} from "three";
import { createMotorcycle, type Motorcycle } from "./motorcycle";
import { DUSK, GLOW, HEADLIGHT, NIGHT, SLOW, TAILLIGHT, shaderColor } from "./palette";
import { terrainHeight, type PathState, type RidePath } from "./ridePath";
import {
  CURTAIN_FRAGMENT,
  CURTAIN_VERTEX,
  DUST_FRAGMENT,
  DUST_VERTEX,
  ROAD_FRAGMENT,
  ROAD_VERTEX,
  SHADOW_FRAGMENT,
  SHADOW_VERTEX,
  SKY_FRAGMENT,
  SKY_VERTEX,
  TERRAIN_FRAGMENT,
  TERRAIN_VERTEX,
} from "./shaders";
import { WIDE_SHOT_MAX_RADIUS, type Shot } from "./shots";

const ROAD_HALF_WIDTH = 1.35;
const ROAD_LIFT = 0.16;
/** Bigger than life: a true-to-scale bike would be lost on the road. */
const BIKE_SCALE = 0.62;
const TERRAIN_SIZE = 1000;
const TERRAIN_SEGMENTS = 250;
const POST_SPACING = 9;
const POSTS_BEHIND = 6;
const POSTS_AHEAD = 34;
const POST_COUNT = (POSTS_BEHIND + POSTS_AHEAD) * 2;
const DUST_COUNT = 420;
const DUST_BOX = 46;
const MAX_ROLL_DEG = 58;

const DEG = Math.PI / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const damp = (from: number, to: number, rate: number, dt: number) =>
  from + (to - from) * (1 - Math.exp(-rate * dt));

/** How far the inside of a banked corner is raised to stay above ground. */
function bankAngle(leanDeg: number): number {
  return clamp(leanDeg * 0.32, -13, 13) * DEG;
}
function roadHeight(x: number, z: number, leanDeg: number): number {
  return terrainHeight(x, z) + ROAD_LIFT + Math.abs(Math.tan(bankAngle(leanDeg))) * ROAD_HALF_WIDTH;
}

export interface SceneFrame {
  state: PathState;
  shot: Shot;
}

/** Everything drawn in WebGL: a landscape, the ride as a banked road, and
 * the bike on it. Knows nothing about React, scrolling or playback; the
 * owner answers `frame(dt)` with where the bike is and which shot to use. */
export class RideScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(45, 1, 0.1, 6000);
  private bike: Motorcycle;
  private shadow: Mesh;
  private posts: InstancedMesh;
  private reflectors: InstancedMesh;
  private uniforms;
  private shot: Shot | null = null;
  private heading = 0;
  private lean = 0;
  private lastS = 0;
  private reveal = 0;
  private modeTarget = 0;
  private dragAz = 0;
  private dragEl = 0;
  private raf = 0;
  private lastMs = 0;
  private running = false;
  private dirty = true;
  private lastView = new Matrix4();
  /** Bike distance, heading and lean in the last picture drawn. */
  private drawn = [Number.NaN, 0, 0];
  private width = 1;
  private height = 1;

  constructor(
    canvas: HTMLCanvasElement,
    private path: RidePath,
    private frame: (dt: number) => SceneFrame,
    private options: { reducedMotion: boolean }
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setClearColor(new Color(NIGHT));

    const sun = new Vector3(0.5, 0, 0.86).normalize();
    this.uniforms = {
      uNight: { value: shaderColor(NIGHT) },
      uDusk: { value: shaderColor(DUSK) },
      uGlow: { value: shaderColor(GLOW) },
      uLow: { value: shaderColor(0x0f202b) },
      uHigh: { value: shaderColor(0x24475a) },
      uLine: { value: shaderColor(0x76a3b5) },
      uSlow: { value: shaderColor(SLOW) },
      uMid: { value: shaderColor(HEADLIGHT) },
      uFast: { value: shaderColor(TAILLIGHT) },
      uSunDir: { value: sun },
      uSize: { value: TERRAIN_SIZE },
      uOrigin: { value: new Vector2() },
      uFog: { value: 0.01 },
      uBike: { value: new Vector3() },
      uBikeDir: { value: new Vector2(0, 1) },
      uBox: { value: DUST_BOX },
      uPixelRatio: { value: 1 },
      uMode: { value: 0 },
      uS: { value: 0 },
      uGhost: { value: 0 },
      uReveal: { value: 0 },
      uWiden: { value: 0 },
    };

    this.scene.add(new HemisphereLight(0x9cc6da, 0x14242e, 1.5));
    const sunLight = new DirectionalLight(GLOW, 2.4);
    sunLight.position.copy(sun).setY(0.5);
    const rim = new DirectionalLight(0xbfe2f2, 1.3);
    rim.position.set(-0.7, 1, -0.6);
    this.scene.add(sunLight, rim);

    this.buildLandscape();
    this.buildRoad();

    this.bike = createMotorcycle();
    this.bike.group.scale.setScalar(BIKE_SCALE);
    this.bike.group.rotation.order = "YXZ";
    this.scene.add(this.bike.group);

    this.shadow = new Mesh(
      new CircleGeometry(0.75, 24).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        vertexShader: SHADOW_VERTEX,
        fragmentShader: SHADOW_FRAGMENT,
        transparent: true,
        depthWrite: false,
      })
    );
    this.shadow.scale.set(0.62, 1, 1.6);
    this.shadow.rotation.order = "YXZ";
    this.shadow.renderOrder = 1;
    this.scene.add(this.shadow);

    this.posts = new InstancedMesh(
      new BoxGeometry(0.07, 0.72, 0.07).translate(0, 0.36, 0),
      new MeshBasicMaterial({ color: 0x35505e }),
      POST_COUNT
    );
    this.reflectors = new InstancedMesh(
      new BoxGeometry(0.1, 0.13, 0.1).translate(0, 0.6, 0),
      new MeshBasicMaterial({ color: 0xffffff }),
      POST_COUNT
    );
    this.posts.frustumCulled = false;
    this.reflectors.frustumCulled = false;
    this.scene.add(this.posts, this.reflectors);
  }

  private shader(vertexShader: string, fragmentShader: string, extra: object = {}): ShaderMaterial {
    return new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, ...extra });
  }

  private buildLandscape(): void {
    const sky = new Mesh(
      new SphereGeometry(1, 32, 24),
      this.shader(SKY_VERTEX, SKY_FRAGMENT, { side: BackSide, depthWrite: false })
    );
    sky.frustumCulled = false;
    sky.renderOrder = -1;

    const ground = new Mesh(
      new PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS).rotateX(-Math.PI / 2),
      this.shader(TERRAIN_VERTEX, TERRAIN_FRAGMENT)
    );
    ground.frustumCulled = false;

    const dustPositions = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < dustPositions.length; i++) dustPositions[i] = Math.random() * DUST_BOX;
    const dustGeometry = new BufferGeometry();
    dustGeometry.setAttribute("position", new BufferAttribute(dustPositions, 3));
    const dust = new Points(
      dustGeometry,
      this.shader(DUST_VERTEX, DUST_FRAGMENT, {
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      })
    );
    dust.frustumCulled = false;
    this.scene.add(sky, ground, dust);
  }

  private buildRoad(): void {
    const { count, x, z, s, speed, lean, maxSpeed, maxLean } = this.path;
    const roadPos = new Float32Array(count * 6);
    const wallPos = new Float32Array(count * 6);
    const side = new Float32Array(count * 2);
    const out = new Float32Array(count * 4);
    const top = new Float32Array(count * 2);
    const dist = new Float32Array(count * 2);
    const data = new Float32Array(count * 4);
    const index = new Uint32Array((count - 1) * 6);

    for (let i = 0; i < count; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(count - 1, i + 1);
      const len = Math.hypot(x[b] - x[a], z[b] - z[a]) || 1;
      const dx = (x[b] - x[a]) / len;
      const dz = (z[b] - z[a]) / len;
      const tilt = Math.tan(bankAngle(lean[i]));
      for (let k = 0; k < 2; k++) {
        const sign = k === 0 ? -1 : 1; // -1 left, +1 right of travel
        const v = i * 2 + k;
        const ex = x[i] - dz * ROAD_HALF_WIDTH * sign;
        const ez = z[i] + dx * ROAD_HALF_WIDTH * sign;
        const lift = ROAD_LIFT + (Math.abs(tilt) - tilt * sign) * ROAD_HALF_WIDTH;
        roadPos.set([ex, terrainHeight(ex, ez) + lift, ez], v * 3);
        wallPos.set([x[i], roadHeight(x[i], z[i], lean[i]) + 0.05, z[i]], v * 3);
        side[v] = sign;
        out.set([-dz * sign, dx * sign], v * 2);
        top[v] = k;
        dist[v] = s[i];
        data[v * 2] = speed[i] / maxSpeed;
        data[v * 2 + 1] = Math.abs(lean[i]) / maxLean;
      }
      if (i < count - 1) {
        const v = i * 2;
        index.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6);
      }
    }

    const strip = (positions: Float32Array, name: string, values: Float32Array) => {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(positions, 3));
      geometry.setAttribute(name, new BufferAttribute(values, 1));
      geometry.setAttribute("aS", new BufferAttribute(dist, 1));
      geometry.setAttribute("aData", new BufferAttribute(data, 2));
      geometry.setIndex(new BufferAttribute(index, 1));
      return geometry;
    };

    const roadGeometry = strip(roadPos, "aSide", side);
    roadGeometry.setAttribute("aOut", new BufferAttribute(out, 2));
    const road = new Mesh(
      roadGeometry,
      this.shader(ROAD_VERTEX, ROAD_FRAGMENT, { side: DoubleSide })
    );
    const curtain = new Mesh(
      strip(wallPos, "aTop", top),
      this.shader(CURTAIN_VERTEX, CURTAIN_FRAGMENT, {
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      })
    );
    road.frustumCulled = false;
    curtain.frustumCulled = false;
    curtain.renderOrder = 2;
    this.scene.add(road, curtain);
  }

  resize(width: number, height: number): void {
    if (width < 1 || height < 1) return;
    this.width = width;
    this.height = height;
    const ratio = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.6 : 1.75);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.uniforms.uPixelRatio.value = ratio;
    this.camera.aspect = width / height;
    this.dirty = true;
    // Resizing clears the canvas, so repaint now rather than flash.
    if (this.lastMs) this.render(0);
  }

  /** Draws the next frame even if nothing moved. */
  invalidate(): void {
    this.dirty = true;
  }

  setColorMode(mode: "speed" | "lean"): void {
    this.modeTarget = mode === "lean" ? 1 : 0;
  }

  /** Turns the camera around the bike, in radians. */
  orbitBy(azimuth: number, elevation: number): void {
    this.dragAz += azimuth;
    this.dragEl = clamp(this.dragEl + elevation, -0.6, 1.2);
  }

  resetOrbit(): void {
    this.dragAz = 0;
    this.dragEl = 0;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastMs = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.1, (now - this.lastMs) / 1000);
      this.lastMs = now;
      this.render(dt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private render(dt: number): void {
    const { state, shot: target } = this.frame(dt);
    const instant = this.options.reducedMotion || this.shot === null;
    const u = this.uniforms;

    // Ease every part of the shot, so switching cameras is one move.
    if (instant || !this.shot) this.shot = { ...target };
    else {
      const rate = target.ease ?? 3.2;
      for (const key of ["az", "el", "dist", "ahead", "wide", "roll", "fov", "ghost", "shiftX", "shiftY"] as const) {
        this.shot[key] = damp(this.shot[key], target[key], rate, dt);
      }
    }
    const shot = this.shot;

    const targetHeading = Math.atan2(state.dirX, state.dirZ);
    const turn = Math.atan2(Math.sin(targetHeading - this.heading), Math.cos(targetHeading - this.heading));
    this.heading = instant ? targetHeading : this.heading + turn * (1 - Math.exp(-7 * dt));
    this.lean = instant ? state.lean : damp(this.lean, state.lean, 9, dt);
    u.uMode.value = instant ? this.modeTarget : damp(u.uMode.value, this.modeTarget, 5, dt);

    this.reveal = instant && this.options.reducedMotion ? 1 : Math.min(1, this.reveal + dt / 2.4);
    const revealEase = 1 - Math.pow(1 - this.reveal, 3);
    u.uReveal.value = Math.max(revealEase * this.path.length, state.s + 60) + 0.01;

    // Bike.
    const y = roadHeight(state.x, state.z, state.lean);
    const probe = 1.2;
    const slope =
      (terrainHeight(state.x + state.dirX * probe, state.z + state.dirZ * probe) -
        terrainHeight(state.x - state.dirX * probe, state.z - state.dirZ * probe)) /
      (probe * 2);
    const roll = clamp(this.lean, -MAX_ROLL_DEG, MAX_ROLL_DEG) * DEG;
    this.bike.group.position.set(state.x, y, state.z);
    this.bike.group.rotation.set(-Math.atan(slope), this.heading, roll);
    this.bike.roll((state.s - this.lastS) / BIKE_SCALE);
    this.lastS = state.s;
    this.shadow.position.set(state.x, y + 0.04, state.z);
    this.shadow.rotation.set(-Math.atan(slope), this.heading, 0);

    u.uBike.value.set(state.x, y, state.z);
    u.uBikeDir.value.set(state.dirX, state.dirZ);
    u.uS.value = state.s;
    u.uGhost.value = shot.ghost;

    this.placeCamera(shot, state, y);
    this.placePosts(state.s);

    // Paused and settled: the picture is identical, so skip the draw.
    this.camera.updateMatrixWorld();
    const view = this.camera.matrixWorld;
    // The bike can move while a wide shot holds the camera in place.
    const bike = [state.s, this.heading, this.lean];
    const still =
      !this.dirty &&
      this.reveal >= 1 &&
      Math.abs(u.uMode.value - this.modeTarget) < 0.002 &&
      bike.every((v, i) => Math.abs(v - this.drawn[i]) < 1e-3) &&
      view.elements.every((v, i) => Math.abs(v - this.lastView.elements[i]) < 1e-5);
    if (still) return;
    this.lastView.copy(view);
    this.drawn = bike;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  }

  private placeCamera(shot: Shot, state: PathState, bikeY: number): void {
    const wide = this.path.radius <= WIDE_SHOT_MAX_RADIUS ? shot.wide : 0;
    // Portrait screens see less sideways, so wide shots back off.
    const backOff = 1 + wide * Math.max(0, 1.15 / this.camera.aspect - 1) * 0.75;
    const dist = shot.dist * backOff;
    const cx = state.x * (1 - wide);
    const cz = state.z * (1 - wide);
    const cy = (bikeY + 0.62) * (1 - wide);

    // Wide shots hold a compass direction; close ones follow the bike.
    const headingShare = this.heading * (1 - wide);
    const angle = headingShare + Math.PI + shot.az + this.dragAz;
    const el = clamp(shot.el + this.dragEl, 0.04, 1.5);
    const flat = Math.cos(el) * dist;

    const px = cx + Math.sin(angle) * flat;
    const pz = cz + Math.cos(angle) * flat;
    const py = Math.max(cy + Math.sin(el) * dist, terrainHeight(px, pz) + 0.7);
    this.camera.position.set(px, py, pz);
    const look = shot.ahead * (1 - wide);
    const lx = cx + Math.sin(this.heading) * look;
    const lz = cz + Math.cos(this.heading) * look;
    const lookY = look > 1 ? cy + (terrainHeight(lx, lz) - terrainHeight(cx, cz)) * 0.6 : cy;
    this.camera.lookAt(lx, lookY, lz);
    this.camera.rotateZ(-this.lean * DEG * shot.roll);

    this.camera.fov = shot.fov;
    this.camera.setViewOffset(
      this.width,
      this.height,
      shot.shiftX * this.width,
      shot.shiftY * this.height,
      this.width,
      this.height
    );
    this.uniforms.uFog.value = 1 / (95 + dist * 2.1);
    this.uniforms.uWiden.value = Math.max(0, dist - 25) / 110;
    // Snap to whole cells so the mesh doesn't shimmer as it follows.
    const cell = TERRAIN_SIZE / TERRAIN_SEGMENTS;
    this.uniforms.uOrigin.value.set(Math.round(cx / cell) * cell, Math.round(cz / cell) * cell);
  }

  private dummy = new Object3D();
  private tint = new Color();
  private postBase = Number.NaN;
  private placePosts(s: number): void {
    const base = Math.floor(s / POST_SPACING) - POSTS_BEHIND;
    const moved = base !== this.postBase;
    this.postBase = base;
    for (let i = 0; i < POST_COUNT / 2; i++) {
      const at = (base + i) * POST_SPACING;
      const onRoad = at >= 0 && at <= this.path.length;
      if (moved) {
        const p = this.path.atDistance(at);
        for (let k = 0; k < 2; k++) {
          const sign = k === 0 ? -1 : 1;
          const x = p.x - p.dirZ * (ROAD_HALF_WIDTH + 0.4) * sign;
          const z = p.z + p.dirX * (ROAD_HALF_WIDTH + 0.4) * sign;
          this.dummy.position.set(x, terrainHeight(x, z), z);
          this.dummy.rotation.y = Math.atan2(p.dirX, p.dirZ);
          this.dummy.scale.setScalar(onRoad ? 1 : 0);
          this.dummy.updateMatrix();
          this.posts.setMatrixAt(i * 2 + k, this.dummy.matrix);
          this.reflectors.setMatrixAt(i * 2 + k, this.dummy.matrix);
        }
      }
      const ahead = at - s;
      const lit = ahead > 0 ? 0.2 + Math.exp(-ahead / 45) : 0.12;
      this.tint.set(HEADLIGHT).multiplyScalar(lit);
      this.reflectors.setColorAt(i * 2, this.tint);
      this.tint.set(TAILLIGHT).multiplyScalar(lit);
      this.reflectors.setColorAt(i * 2 + 1, this.tint);
    }
    if (moved) {
      this.posts.instanceMatrix.needsUpdate = true;
      this.reflectors.instanceMatrix.needsUpdate = true;
    }
    if (this.reflectors.instanceColor) this.reflectors.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.stop();
    this.scene.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh || (object as Points).isPoints) mesh.geometry.dispose();
      const material = (object as { material?: Material | Material[] }).material;
      for (const m of Array.isArray(material) ? material : material ? [material] : []) {
        (m as MeshBasicMaterial).map?.dispose();
        m.dispose();
      }
    });
    this.posts.dispose();
    this.reflectors.dispose();
    this.renderer.dispose();
  }
}
