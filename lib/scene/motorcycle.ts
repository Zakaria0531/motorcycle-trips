import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector2,
  Vector3,
  type Material,
} from "three";
import { HEADLIGHT, TAILLIGHT } from "./palette";

// A naked sport bike and rider built from primitives, so there's no model
// file to download or license. Dimensions are metres: +Z is forward, +Y is
// up, and the tyres touch y = 0.

const WHEEL_RADIUS = 0.32;
const FRONT_AXLE = 0.72;
const REAR_AXLE = -0.72;

export interface Motorcycle {
  group: Group;
  /** Turns the wheels for a distance travelled, in metres. */
  roll: (metres: number) => void;
}

function glowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.25, "rgba(255,255,255,0.45)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

/** Extrudes a side profile, given as [forward, up] pairs, to a width. */
function panel(profile: Array<[number, number]>, width: number, material: Material): Mesh {
  const shape = new Shape();
  shape.moveTo(...profile[0]);
  shape.splineThru([...profile.slice(1), profile[0]].map(([z, y]) => new Vector2(z, y)));
  const bevel = Math.min(0.05, width * 0.3);
  const geometry = new ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.6,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geometry.translate(0, 0, -(width - bevel * 2) / 2);
  geometry.rotateY(-Math.PI / 2);
  return new Mesh(geometry, material);
}

/** A round bar between two points. */
function limb(from: Vector3, to: Vector3, radius: number, material: Material, tip = radius): Mesh {
  const length = from.distanceTo(to);
  const geometry =
    tip === radius
      ? new CapsuleGeometry(radius, length, 6, 12)
      : new CylinderGeometry(tip, radius, length, 14);
  const mesh = new Mesh(geometry, material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return mesh;
}

export function createMotorcycle(): Motorcycle {
  const group = new Group();

  const paint = new MeshStandardMaterial({ color: TAILLIGHT, roughness: 0.32, metalness: 0.25 });
  const dark = new MeshStandardMaterial({ color: 0x1c262d, roughness: 0.6, metalness: 0.4 });
  const rubber = new MeshStandardMaterial({ color: 0x10161a, roughness: 0.95 });
  const metal = new MeshStandardMaterial({ color: 0x9fb0b8, roughness: 0.3, metalness: 0.85 });
  const leather = new MeshStandardMaterial({ color: 0x2c3c48, roughness: 0.75 });
  const helmet = new MeshStandardMaterial({ color: 0xf4ead6, roughness: 0.25, metalness: 0.1 });
  const visor = new MeshStandardMaterial({ color: 0x0b1115, roughness: 0.1, metalness: 0.7 });

  const wheel = (z: number, tube: number) => {
    const hub = new Group();
    const tyre = new Mesh(new TorusGeometry(WHEEL_RADIUS - tube, tube, 14, 36), rubber);
    const rim = new Mesh(new TorusGeometry(WHEEL_RADIUS - tube * 1.9, 0.018, 8, 32), paint);
    hub.add(tyre, rim);
    for (let i = 0; i < 5; i++) {
      const spoke = new Mesh(new BoxGeometry(0.03, (WHEEL_RADIUS - tube) * 0.95, 0.035), metal);
      const angle = (i / 5) * Math.PI * 2;
      const reach = (WHEEL_RADIUS - tube) * 0.45;
      spoke.position.set(Math.cos(angle) * reach, Math.sin(angle) * reach, 0);
      spoke.rotation.z = angle - Math.PI / 2;
      hub.add(spoke);
    }
    const axle = new Mesh(new CylinderGeometry(0.05, 0.05, 0.16, 12), metal);
    axle.rotation.x = Math.PI / 2;
    hub.add(axle);
    // The torus lies in XY; an outer group turns it to face sideways so the
    // inner one can spin on its own axle.
    const mount = new Group();
    mount.rotation.y = Math.PI / 2;
    mount.position.set(0, WHEEL_RADIUS, z);
    mount.add(hub);
    group.add(mount);
    return hub;
  };
  const front = wheel(FRONT_AXLE, 0.065);
  const rear = wheel(REAR_AXLE, 0.095);

  // Engine and frame, tank, tail, front cowl, belly pan.
  group.add(
    panel([[-0.34, 0.36], [0.02, 0.26], [0.36, 0.34], [0.42, 0.62], [0.1, 0.74], [-0.28, 0.66]], 0.32, dark),
    panel([[0.4, 0.78], [0.36, 0.98], [0.12, 1.04], [-0.12, 0.9], [-0.14, 0.76], [0.12, 0.68]], 0.32, paint),
    panel([[-0.12, 0.76], [-0.16, 0.86], [-0.55, 0.92], [-0.9, 1.06], [-0.84, 0.95], [-0.42, 0.74]], 0.2, paint),
    panel([[0.4, 0.74], [0.64, 0.74], [0.76, 0.88], [0.62, 1.04], [0.46, 1.1], [0.38, 0.92]], 0.26, paint),
    panel([[0.3, 0.24], [0.4, 0.36], [0.1, 0.36], [-0.3, 0.32], [-0.22, 0.22]], 0.26, paint)
  );

  for (const side of [-1, 1]) {
    const x = side * 0.1;
    group.add(
      limb(new Vector3(x, WHEEL_RADIUS, FRONT_AXLE), new Vector3(x, 0.98, 0.44), 0.026, metal),
      limb(new Vector3(x * 1.05, WHEEL_RADIUS, REAR_AXLE), new Vector3(x * 1.05, 0.48, -0.18), 0.034, metal),
      // Rider: thigh, shin, boot, upper arm, forearm.
      limb(new Vector3(side * 0.1, 0.96, -0.3), new Vector3(side * 0.21, 0.86, 0.1), 0.08, leather),
      limb(new Vector3(side * 0.21, 0.86, 0.1), new Vector3(side * 0.18, 0.45, -0.2), 0.058, leather),
      limb(new Vector3(side * 0.18, 0.41, -0.22), new Vector3(side * 0.18, 0.39, -0.02), 0.045, rubber),
      limb(new Vector3(side * 0.19, 1.37, 0.04), new Vector3(side * 0.31, 1.13, 0.2), 0.055, leather),
      limb(new Vector3(side * 0.31, 1.13, 0.2), new Vector3(side * 0.31, 1.06, 0.42), 0.046, leather)
    );
  }
  group.add(
    limb(new Vector3(-0.36, 1.05, 0.43), new Vector3(0.36, 1.05, 0.43), 0.018, metal),
    limb(new Vector3(-0.17, 0.36, -0.1), new Vector3(-0.19, 0.6, -0.78), 0.05, metal, 0.062)
  );

  // Torso: two overlapping capsules read as a hunched back.
  const torso = limb(new Vector3(0, 0.98, -0.3), new Vector3(0, 1.33, 0.0), 0.15, leather);
  torso.scale.x = 1.15;
  const shoulders = limb(new Vector3(-0.13, 1.36, 0.03), new Vector3(0.13, 1.36, 0.03), 0.095, leather);
  const head = new Mesh(new SphereGeometry(0.145, 24, 18), helmet);
  head.position.set(0, 1.57, 0.16);
  head.scale.set(0.92, 1, 1.12);
  const shield = new Mesh(new SphereGeometry(0.142, 20, 12, 0, Math.PI, 1.1, 0.75), visor);
  shield.position.set(0, 1.57, 0.18);
  shield.scale.set(0.93, 1, 1.12);
  const stripe = new Mesh(new TorusGeometry(0.146, 0.012, 6, 32, Math.PI), paint);
  stripe.position.copy(head.position);
  stripe.rotation.y = Math.PI / 2;
  stripe.scale.set(1.12, 1, 1);
  group.add(torso, shoulders, head, shield, stripe);

  // Lamps, plus a Dutch plate at the back.
  const headlight = new Mesh(new SphereGeometry(0.06, 16, 12), new MeshBasicMaterial({ color: 0xfff6e2 }));
  headlight.position.set(0, 0.88, 0.75);
  const taillight = new Mesh(new BoxGeometry(0.15, 0.035, 0.03), new MeshBasicMaterial({ color: TAILLIGHT }));
  taillight.position.set(0, 1.02, -0.9);
  const plate = new Mesh(
    new BoxGeometry(0.17, 0.12, 0.01),
    new MeshStandardMaterial({ color: 0xf5c52b, roughness: 0.6 })
  );
  plate.position.set(0, 0.8, -0.82);
  plate.rotation.x = 0.25;
  group.add(headlight, taillight, plate);

  const texture = glowTexture();
  const flare = (color: number, size: number, opacity: number, y: number, z: number) => {
    const sprite = new Sprite(
      new SpriteMaterial({
        map: texture,
        color,
        opacity,
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
      })
    );
    sprite.scale.setScalar(size);
    sprite.position.set(0, y, z);
    group.add(sprite);
  };
  flare(HEADLIGHT, 1.1, 0.7, 0.88, 0.86);
  flare(TAILLIGHT, 0.75, 0.75, 1.02, -0.97);

  return {
    group,
    roll(metres) {
      const angle = metres / WHEEL_RADIUS;
      front.rotation.z -= angle;
      rear.rotation.z -= angle;
    },
  };
}
