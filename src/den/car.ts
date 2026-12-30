import * as THREE from "three";
import type { CarState } from "./driving";
import { effect, glowMaterial, InkMaterial, inkFrom, PALETTE } from "./materials";

/**
 * The car. The body is Khronos' "Car Concept" (Eric Chadwick, CC BY 4.0; credited in the map), with
 * its logos and interior removed, painted black. The blades and the light bars are
 * ours. No wings, no fins, no emblem.
 */

const SCALE = 1.12;
const WHEEL_RADIUS = 0.385;
const FRONT_AXLE = 1.49;
const REAR_AXLE = -1.31;
const TRACK = 0.98;
/** Seconds each part takes to fly in, and the gap between parts. */
const FLY = 1.15;
const GAP = 0.12;

type Part = { node: THREE.Object3D; home: THREE.Vector3; from: THREE.Vector3; spin: THREE.Vector3; delay: number };

export type Car = {
  root: THREE.Group;
  /** Where the red light behind the car sits, in the world. */
  tail: THREE.Vector3;
  /** 0 to `assemblySeconds`: parts fly in. */
  assemble(seconds: number): void;
  readonly assemblySeconds: number;
  update(state: CarState, delta: number, braking: boolean, lights: number): void;
};

export function createCar(source: THREE.Object3D): Car {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(SCALE);
  root.add(body);

  const tailGlow = glowMaterial(PALETTE.red, 1);
  const headGlow = glowMaterial("#dfeaff", 6);
  const matte = new InkMaterial({ lit: "#5b636e", shade: "#050506", body: true });
  const skins: Record<string, THREE.Material> = {
    paint: new InkMaterial({ lit: "#f4f4f1", shade: "#050506", kind: "car" }),
    trim: matte,
    dark: new InkMaterial({ lit: "#23272d", shade: "#020203", body: true }),
    glass: new InkMaterial({ lit: "#9fb4cc", shade: "#020204", kind: "car" }),
    rim: new InkMaterial({ lit: "#c9ced6", shade: "#0a0b0d", body: true }),
    rimdark: matte,
    brake: new InkMaterial({ lit: PALETTE.red, shade: "#3a0408", body: true }),
    tail: tailGlow,
    head: headGlow,
  };

  const parts: Part[] = [];
  const wheels: { turn: THREE.Group; spin: THREE.Object3D; front: boolean }[] = [];
  const order = ["chassis", "wheels", "skirt", "rear", "doorL", "doorR", "hood", "roof", "glass", "kit"];
  const fly = (node: THREE.Object3D, group: string, extra = 0) => {
    const seed = parts.length * 2.399;
    parts.push({
      node,
      home: node.position.clone(),
      from: new THREE.Vector3(Math.cos(seed) * 9, 3 + (parts.length % 4) * 1.7, Math.sin(seed) * 9),
      spin: new THREE.Vector3(Math.sin(seed * 3) * 4, Math.cos(seed * 2) * 5, Math.sin(seed) * 3),
      delay: order.indexOf(group) * GAP * 1.6 + extra * GAP,
    });
  };

  const model = source.getObjectByName("car") ?? source;
  const dress = (node: THREE.Object3D) =>
    node.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const name = (child.material as THREE.Material).name;
      child.material = skins[name] ?? inkFrom(child.material as THREE.Material, { body: true });
    });

  for (const child of [...model.children]) {
    if (child.name.startsWith("wheel")) continue;
    const node = child.clone(true);
    dress(node);
    body.add(node);
    fly(node, node.name);
  }
  for (const [name, side] of [["wheelL", 1], ["wheelR", -1]] as const) {
    const wheel = model.getObjectByName(name);
    if (!wheel) continue;
    for (const [axle, front] of [[FRONT_AXLE, true], [REAR_AXLE, false]] as const) {
      const turn = new THREE.Group();
      turn.position.set(side * TRACK, WHEEL_RADIUS, axle);
      const spin = wheel.clone(true);
      spin.position.set(0, 0, 0);
      dress(spin);
      // Wider at the back.
      spin.scale.multiply(new THREE.Vector3(front ? 1 : 1.14, 1, 1));
      turn.add(spin);
      body.add(turn);
      wheels.push({ turn, spin, front });
      fly(turn, "wheels", wheels.length);
    }
  }

  // Our own pieces.
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, position: [number, number, number], rotation: [number, number, number] = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    body.add(mesh);
    fly(mesh, "kit", parts.length % 5);
    return mesh;
  };
  const blade = (points: [number, number][], depth: number) =>
    new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
  // Front splitter: a flat, clipped plate under the nose.
  add(blade([[-1.02, 0], [-0.86, 0.34], [-0.34, 0.5], [0.34, 0.5], [0.86, 0.34], [1.02, 0]], 0.035), matte, [0, 0.13, 2.02], [Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) {
    // Sill plates and a slab over each rear wheel.
    add(new THREE.BoxGeometry(0.07, 0.17, 1.75), matte, [side * 1.09, 0.2, 0.12], [0, 0, side * 0.24]);
    add(new THREE.BoxGeometry(0.16, 0.03, 0.42), headGlow, [side * 0.62, 0.225, 2.36], [0.1, side * -0.35, 0]).scale.set(1, 0.6, 0.12);
  }
  // One red bar across the tail.
  add(new THREE.BoxGeometry(1.12, 0.03, 0.03), tailGlow, [0, 0.705, -1.93]);
  add(new THREE.BoxGeometry(0.03, 0.02, 0.62), tailGlow, [0, 1.255, -0.18]);

  const beams = [-0.68, 0.68].map((x) => {
    const beam = headBeam();
    beam.position.set(x * SCALE, 0.73, 2.42);
    root.add(beam);
    return beam;
  });

  const tail = new THREE.Vector3();
  const assemblySeconds = Math.max(...parts.map((p) => p.delay)) + FLY;
  let roll = 0;
  let squat = 0;
  let lastSpeed = 0;
  let turnAngle = 0;

  return {
    root,
    tail,
    assemblySeconds,
    assemble(seconds) {
      for (const { node, home, from, spin, delay } of parts) {
        const t = THREE.MathUtils.clamp((seconds - delay) / FLY, 0, 1);
        const left = (1 - t) ** 3;
        node.visible = t > 0;
        const angle = left * 2.6;
        node.position.set(
          home.x + (from.x * Math.cos(angle) - from.z * Math.sin(angle)) * left,
          home.y + from.y * left,
          home.z + (from.x * Math.sin(angle) + from.z * Math.cos(angle)) * left,
        );
        if (t < 1) {
          node.userData.rest ??= node.rotation.clone();
          const rest = node.userData.rest as THREE.Euler;
          node.rotation.set(rest.x + spin.x * left, rest.y + spin.y * left, rest.z + spin.z * left);
        } else if (node.userData.rest) {
          node.rotation.copy(node.userData.rest as THREE.Euler);
          delete node.userData.rest;
        }
      }
    },
    update(state, delta, braking, lights) {
      root.position.set(state.x, state.y, state.z);
      root.rotation.set(-state.pitch, state.heading, 0, "YXZ");
      const pull = delta > 0 ? (state.speed - lastSpeed) / delta : 0;
      lastSpeed = state.speed;
      const ease = 1 - Math.exp(-7 * delta);
      squat += (THREE.MathUtils.clamp(pull * -0.0022, -0.035, 0.045) - squat) * ease;
      roll += (THREE.MathUtils.clamp(state.steer * state.speed * 0.0021, -0.055, 0.055) - roll) * ease;
      body.rotation.set(squat, 0, roll);
      turnAngle += (state.speed * delta) / (WHEEL_RADIUS * SCALE);
      for (const { turn, spin, front } of wheels) {
        if (front) turn.rotation.y = state.steer * 0.42;
        spin.rotation.x = turnAngle;
      }
      tailGlow.color.set(PALETTE.red).multiplyScalar((braking ? 1 : 0.7) * lights + 0.06);
      headGlow.color.set("#dfeaff").multiplyScalar(lights + 0.05);
      for (const beam of beams) (beam.material as THREE.ShaderMaterial).uniforms.uStrength.value = 0.085 * lights;
      tail.set(0, 0.8, -3).applyMatrix4(root.matrixWorld);
    },
  };
}

function headBeam() {
  const geometry = new THREE.CylinderGeometry(0.07, 2.1, 12, 24, 1, true).translate(0, -6, 0).rotateX(-Math.PI / 2 - 0.045);
  const material = effect(new THREE.ShaderMaterial({
    uniforms: { uStrength: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vAlong;
      void main() { vAlong = uv.y; vec4 v = modelViewMatrix * vec4(position, 1.0); vV = -normalize(v.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float uStrength; varying vec3 vN; varying vec3 vV; varying float vAlong;
      void main() { float core = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(1.0, 0.97, 0.88) * smoothstep(0.0, 0.9, core) * vAlong * vAlong * uStrength, 1.0); }`,
  }));
  return new THREE.Mesh(geometry, material);
}
