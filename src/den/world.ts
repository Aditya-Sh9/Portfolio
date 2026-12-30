import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createCar, type Car } from "./car";
import { createCave, lightRock, PILLARS, SHAFT } from "./cave";
import { createCarState, rest, stepCar, type DriveInput } from "./driving";
import { groundHeight, parkingSpot, routeTo, stationAt, stationById, STATIONS, type RoadPoint, type StationId } from "./layout";
import { createMaterials, InkMaterial, PALETTE, uniforms } from "./materials";
import { castMoon, createNoir } from "./noir";
import { createPlatforms } from "./platforms";
import type { DenSound } from "./sound";
import { createStations, type DenAction, type DenTouchEvent } from "./stations";

export type Quality = "high" | "medium" | "low";
export type Mode = "loading" | "intro" | "drive" | "travel" | "visit" | "leaving";

/** Read every frame by the map and the speedometer; not React state, so nothing re-renders. */
export type Telemetry = { x: number; z: number; heading: number; speed: number };

/** One picture in a station's scene, in the station's own axes: +x is on the visitor's left, +z away from the road. */
export type Shot = { eye: [number, number, number]; look: [number, number, number]; fov?: number };

export type DenOptions = {
  quality: Quality;
  /** No fall, no swooping camera. */
  calm: boolean;
  sound: DenSound;
  onProgress(done: number): void;
  onMode(mode: Mode): void;
  /** The station the car is at, when it could stop there. */
  onNear(id: StationId | null): void;
  onArrive(id: StationId): void;
  /** Something at a station was touched. */
  onTouch(event: DenTouchEvent): void;
  onLost(): void;
};

export type Den = {
  readonly telemetry: Telemetry;
  /** Buttons on the screen write here; keys are added on top. */
  readonly touch: DriveInput;
  begin(): void;
  skip(): void;
  visit(id: StationId): void;
  resume(): void;
  travel(id: StationId): void;
  act(id: StationId, action: DenAction): void;
  /** Where the camera stands while visiting; null is the usual place. */
  shot(shot: Shot | null): void;
  /** The pointer over the picture while visiting. Says whether there is something to touch there. */
  point(kind: "move" | "down" | "up", x: number, y: number): boolean;
  /** Room the captions take, in CSS pixels, so the exhibit stays centred in what is left. Negative is on the left. */
  inset(right: number, bottom: number): void;
  look(dx: number, dy: number): void;
  leave(): Promise<void>;
  destroy(): void;
};

const ASSETS = "/den";
const SETTINGS = {
  high: { ratio: 2, fall: 2, moon: 4096, bats: 110, dust: 260, mist: 60 },
  medium: { ratio: 1.5, fall: 1.2, moon: 4096, bats: 70, dust: 160, mist: 36 },
  low: { ratio: 1.3, fall: 1, moon: 2048, bats: 40, dust: 90, mist: 16 },
} as const;

/** When things happen on the way in, in seconds from the drop. */
const INTRO = { car: 4.7, ignite: 8.1, end: 9.4 } as const;

const ease = (rate: number, delta: number) => 1 - Math.exp(-rate * delta);
const angleTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export async function createDen(host: HTMLElement, options: DenOptions): Promise<Den> {
  const { sound, calm } = options;
  const settings = SETTINGS[options.quality];

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", stencil: false, depth: false });
  renderer.toneMapping = THREE.NoToneMapping;
  const canvas = renderer.domElement;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  host.append(canvas);

  const manager = new THREE.LoadingManager();
  const progress = new Map<string, number>();
  const report = (key: string, value: number) => {
    progress.set(key, value);
    let sum = 0;
    for (const v of progress.values()) sum += v;
    options.onProgress(sum / progress.size);
  };
  const gltf = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
  const loadModel = async (name: string) => {
    report(name, 0);
    const file = await gltf.loadAsync(`${ASSETS}/${name}.glb`, (e) => e.total && report(name, (e.loaded / e.total) * 0.95));
    report(name, 1);
    return file.scene;
  };
  const anisotropy = Math.min(options.quality === "low" ? 4 : 8, renderer.capabilities.getMaxAnisotropy());

  // The scene goes up while these arrive; pictures on the screens may come later still.
  let loaded;
  try {
    loaded = await Promise.all([loadModel("props"), loadModel("car")]);
  } catch (error) {
    renderer.dispose();
    canvas.remove();
    throw error;
  }
  const [props, carModel] = loaded;

  let disposed = false;
  const pictures: Promise<void>[] = [];
  const picture = (src: string) => {
    const texture = new THREE.Texture();
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    texture.flipY = false;
    const material = new THREE.MeshBasicMaterial({ map: texture });
    pictures.push(
      fetch(src)
        .then((response) => response.blob())
        .then((blob) => createImageBitmap(blob, { resizeWidth: options.quality === "low" ? 1024 : 1600, resizeQuality: "high", imageOrientation: "flipY" }))
        .then((image) => {
          if (disposed) return image.close();
          texture.image = image;
          texture.needsUpdate = true;
        })
        // A missing picture leaves a dark screen, nothing worse.
        .catch(() => {}),
    );
    return material;
  };

  const scene = new THREE.Scene();
  scene.background = uniforms.uHaze.value;

  const glowAt = uniforms.uGlowAt.value;
  const glowColor = uniforms.uGlowColor.value;
  glowAt.forEach((at) => at.set(0, -500, 0, 1));
  const materials = createMaterials();
  const cave = createCave(materials, settings);
  const platforms = createPlatforms(materials);
  const stations = createStations(materials, props, picture, { at: glowAt, color: glowColor }, (event) => options.onTouch(event));
  scene.add(cave.group, platforms.group, stations.group);
  uniforms.uMoonAt.value.set(34, 78, -26);
  lightRock(cave.group, STATIONS.map((_, i) => ({ at: glowAt[i], color: glowColor[i] })));
  // Small models by station, so far ones can be left out. Together they are half of all the triangles.
  const small: { mesh: THREE.Mesh; x: number; z: number }[] = [];
  stations.group.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !node.userData.small) return;
    node.geometry.computeBoundingSphere();
    const { x, z } = node.geometry.boundingSphere!.center;
    small.push({ mesh: node, x, z });
  });
  // Pieces in flight are nowhere near their resting box, so they are only culled once landed.
  const landed = (yes: boolean) => {
    for (const group of [platforms.group, stations.group]) {
      group.traverse((node) => {
        if (node instanceof THREE.Mesh && node.geometry.hasAttribute("aPiece")) node.frustumCulled = yes;
      });
    }
  };
  const TAIL_GLOW = 9;
  const FILL_GLOW = 10;
  glowAt[TAIL_GLOW].w = 9;
  glowAt[FILL_GLOW].w = 16;

  const car: Car = createCar(carModel);
  scene.add(car.root);
  const start = parkingSpot(stationById("arrival"));
  const state = createCarState(start.x, start.z, start.heading);
  // Driving runs in fixed steps, which never line up with the screen's frames. `real` is the car after
  // the last step, `before` the one before it, and `state` (what is drawn) is always in between.
  const real = { ...state };
  const before = { ...state };
  const between = (t: number) => {
    for (const key of Object.keys(state) as (keyof typeof state)[]) state[key] = before[key] + (real[key] - before[key]) * t;
  };

  const camera = new THREE.PerspectiveCamera(52, 1, 0.3, 260);
  const noir = createNoir(renderer);

  let mode: Mode = "loading";
  let ratio = Math.min(window.devicePixelRatio, settings.ratio);
  // The way in is a fall at speed with every piece in the air: smoothness counts there, not detail.
  const drawnRatio = () => (mode === "loading" || mode === "intro" ? Math.min(ratio, settings.fall) : ratio);
  let width = 1;
  let height = 1;
  const inset = { right: 0, bottom: 0 };
  const shown = { right: 0, bottom: 0 };
  const resize = () => {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    const sharp = drawnRatio();
    renderer.setPixelRatio(sharp);
    renderer.setSize(width, height, false);
    noir.resize(width * sharp, height * sharp, sharp);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const watcher = new ResizeObserver(resize);
  watcher.observe(host);
  resize();

  const telemetry: Telemetry = { x: state.x, z: state.z, heading: state.heading, speed: 0 };
  const touch: DriveInput = { throttle: 0, steer: 0, handbrake: false, boost: false };
  const keys = new Set<string>();
  const input: DriveInput = { throttle: 0, steer: 0, handbrake: false, boost: false };
  const typing = (target: EventTarget | null) => target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]") !== null;
  const DRIVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "ShiftLeft", "ShiftRight"]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || typing(event.target) || !DRIVE_KEYS.has(event.code)) return;
    if (mode !== "drive" && mode !== "travel") return;
    // A focused button should still be pressable with the space bar.
    if (event.code === "Space" && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    keys.add(event.code);
  };
  const onKeyUp = (event: KeyboardEvent) => keys.delete(event.code);
  const onBlur = () => keys.clear();
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  const readInput = () => {
    const has = (...codes: string[]) => codes.some((code) => keys.has(code));
    const clamp = (n: number) => Math.max(-1, Math.min(1, n));
    input.throttle = clamp(touch.throttle + Number(has("KeyW", "ArrowUp")) - Number(has("KeyS", "ArrowDown")));
    // Positive steers left.
    input.steer = clamp(touch.steer + Number(has("KeyA", "ArrowLeft")) - Number(has("KeyD", "ArrowRight")));
    input.handbrake = touch.handbrake || has("Space");
    input.boost = touch.boost || has("ShiftLeft", "ShiftRight");
  };

  const setMode = (next: Mode) => {
    const before = drawnRatio();
    mode = next;
    if (drawnRatio() !== before) resize();
    if (next !== "drive" && next !== "travel") keys.clear();
    options.onMode(next);
  };
  let near: StationId | null = null;
  let clock = 0;
  let visiting: StationId | null = null;
  let parked = 1;
  // Braking to a stop inside a station begins its scene, but not where one has just been.
  let settled = 0;
  let fresh = false;
  const parkFrom = { x: 0, z: 0, heading: 0 };
  let route: RoadPoint[] = [];
  let travelled = 0;
  let travelSpeed = 0;
  let destination: StationId | null = null;
  let shake = 0;
  let ignited = false;
  let lights = 0;
  let leaving: { from: THREE.Vector3; time: number; done: () => void } | null = null;

  const eye = new THREE.Vector3();
  const gaze = new THREE.Vector3();
  const wantEye = new THREE.Vector3();
  const wantGaze = new THREE.Vector3();
  const orbit = { yaw: 0, pitch: 0, idle: 9 };
  let follow = state.heading;
  let zoom = 52;

  const carried = { x: state.x, y: state.y, z: state.z };
  const chase = (delta: number, snap = false) => {
    // The camera is carried along with the car and only its place around the car is eased. Easing toward
    // a moving car instead leaves a gap that changes with every frame's length, and the picture shakes.
    const moved = [state.x - carried.x, state.y - carried.y, state.z - carried.z] as const;
    Object.assign(carried, { x: state.x, y: state.y, z: state.z });
    if (!snap && Math.hypot(...moved) < 4) {
      eye.x += moved[0];
      eye.y += moved[1];
      eye.z += moved[2];
      gaze.x += moved[0];
      gaze.y += moved[1];
      gaze.z += moved[2];
    }
    const speed = Math.abs(state.speed);
    const reverse = state.speed < -2;
    follow += angleTo(follow, state.heading + (reverse ? Math.PI : 0)) * (snap ? 1 : ease(reverse ? 2.2 : 3.6 + speed * 0.05, delta));
    orbit.idle += delta;
    if (orbit.idle > 1.6 && speed > 2) {
      orbit.yaw *= 1 - ease(2.2, delta);
      orbit.pitch *= 1 - ease(2.2, delta);
    }
    const narrow = camera.aspect < 0.8 ? 1.35 : 1;
    const back = (6.7 + speed * 0.045) * narrow;
    const yaw = follow + orbit.yaw;
    const lift = 0.27 + orbit.pitch;
    wantEye.set(state.x - Math.sin(yaw) * back * Math.cos(lift), state.y + 1.05 + Math.sin(lift) * back, state.z - Math.cos(yaw) * back * Math.cos(lift));
    for (const p of PILLARS) {
      const dx = wantEye.x - p.x;
      const dz = wantEye.z - p.z;
      const d = Math.hypot(dx, dz);
      const clear = p.r * 1.75;
      if (d < clear) {
        wantEye.x = p.x + (dx / d) * clear;
        wantEye.z = p.z + (dz / d) * clear;
      }
    }
    const ahead = 3.2 * Math.cos(orbit.yaw);
    wantGaze.set(state.x + Math.sin(follow) * ahead, state.y + 1.15 + state.pitch * 2, state.z + Math.cos(follow) * ahead);
    eye.lerp(wantEye, snap ? 1 : ease(6, delta));
    gaze.lerp(wantGaze, snap ? 1 : ease(8, delta));
    zoom = THREE.MathUtils.lerp(zoom, 54 + speed * 0.22 + (input.boost && speed > 10 ? 2 : 0), snap ? 1 : ease(1.6, delta));
  };

  const viewStation = (id: StationId, delta: number) => {
    const station = stationById(id);
    const sin = Math.sin(station.angle);
    const cos = Math.cos(station.angle);
    const put = (out: THREE.Vector3, x: number, y: number, z: number) => out.set(station.x + x * cos + z * sin, station.y + y, station.z - x * sin + z * cos);
    const room = Math.max(0.45, (width - Math.abs(inset.right)) / Math.max(1, height - inset.bottom));
    const narrow = Math.max(1, 1.25 / room) ** 1.7;
    const view = shot ?? { eye: [2.6, 3.5, id === "arrival" ? -6.4 : -6.6], look: [0, 3.1, 9], fov: 52 };
    // On a tall screen, step back along the line of sight until the same width fits.
    const back = narrow - 1;
    put(wantEye, view.eye[0] + (view.eye[0] - view.look[0]) * back, view.eye[1] + (view.eye[1] - view.look[1]) * back * 0.5, view.eye[2] + (view.eye[2] - view.look[2]) * back);
    put(wantGaze, ...view.look);
    eye.lerp(wantEye, calm ? 1 : ease(4.2, delta));
    gaze.lerp(wantGaze, calm ? 1 : ease(4.8, delta));
    zoom = THREE.MathUtils.lerp(zoom, view.fov ?? 52, calm ? 1 : ease(4, delta));
  };

  // Touching things: a ray from the pointer, then an upright plane to drag along.
  const ray = new THREE.Raycaster();
  const spot = new THREE.Vector2();
  const touchAt = new THREE.Vector3();
  const upright = new THREE.Plane();
  let shot: Shot | null = null;
  let warmId: number | null = null;
  let heldId: number | null = null;
  const pressedAt = { x: 0, y: 0 };
  const point = (kind: "move" | "down" | "up", x: number, y: number) => {
    const exhibit = visiting ? stations.exhibits.get(visiting) : undefined;
    const base = visiting ? stations.bases.get(visiting) : undefined;
    if (!exhibit?.hot || !base || mode !== "visit") return false;
    ray.setFromCamera(spot.set((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    const local = (at: THREE.Vector3) => at.applyMatrix4(new THREE.Matrix4().copy(base).invert());
    if (heldId !== null) {
      const at = ray.ray.intersectPlane(upright, touchAt);
      const moved = Math.hypot(x - pressedAt.x, y - pressedAt.y) > 6;
      if (kind === "up") {
        heldId = null;
        exhibit.up?.(at ? local(touchAt) : touchAt, moved);
      } else if (at && moved) exhibit.drag?.(local(touchAt));
      return true;
    }
    let best: { id: number; at: THREE.Vector3; far: number } | null = null;
    for (const { object, id } of exhibit.hot) {
      const [hit] = ray.intersectObject(object, true);
      if (hit && (!best || hit.distance < best.far)) best = { id, at: hit.point, far: hit.distance };
    }
    const id = best?.id ?? null;
    if (id !== warmId) {
      warmId = id;
      exhibit.over?.(id);
    }
    if (best && kind === "down") {
      heldId = best.id;
      pressedAt.x = x;
      pressedAt.y = y;
      upright.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1).transformDirection(base), best.at);
      exhibit.down?.(best.id, local(touchAt.copy(best.at)));
    }
    return best !== null;
  };

  // Down the shaft, once round the cave while it builds itself, then in behind the car.
  const flight = new THREE.CatmullRomCurve3(
    [[0, SHAFT.top - 8, 0.5], [0, 78, 1], [3, 50, 3], [19, 24, 12], [30, 15, -8], [18, 10, -28], [-12, 6.5, -24], [-13, 3.6, -10], [-4.5, 2.4, -7.2], [0, 2.85, -6.7]].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    "centripetal",
  );
  const flightGaze = new THREE.CatmullRomCurve3(
    [[0, 0, 0], [0, 0, 0.4], [0, 0, 1], [8, 0, 8], [-6, 2, 10], [0, 2.5, 6], [0, 1.4, 1], [0, 0.9, 0], [0, 1, 0.8], [0, 1.15, 3.2]].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    "centripetal",
  );
  let nextClank = 1.2;
  const intro = (delta: number) => {
    const t = clock;
    uniforms.uAssemble.value = t - 0.7;
    stations.settle(t - 0.7);
    platforms.marks.visible = t > 5;
    car.assemble(t - INTRO.car);
    const fall = Math.min(1, t / 1.9);
    const glide = THREE.MathUtils.clamp((t - 1.9) / (INTRO.end - 1.9), 0, 1);
    // Leaves the drop at speed and settles gently behind the car.
    const sweep = 1 - (1 - glide) ** 2.2;
    const u = fall < 1 ? fall * fall * 0.222 : 0.222 + sweep * 0.778;
    flight.getPoint(Math.min(1, u), wantEye);
    flightGaze.getPoint(Math.min(1, u), wantGaze);
    const settleIn = t < 0.05 ? 1 : ease(9, delta);
    eye.lerp(wantEye, settleIn);
    gaze.lerp(wantGaze, settleIn);
    zoom = THREE.MathUtils.lerp(zoom, fall < 1 ? 78 : 56, ease(2.4, delta));
    if (t > nextClank && t < 7.6) {
      nextClank = t + 0.09 + Math.random() * 0.2;
      sound.clank();
      if (!calm) shake = Math.max(shake, 0.12);
    }
    if (!ignited && t > INTRO.ignite) {
      ignited = true;
      sound.ignite();
      shake = Math.max(shake, 0.35);
    }
    lights = THREE.MathUtils.damp(lights, t > INTRO.ignite ? (t < INTRO.ignite + 0.32 && Math.sin(t * 60) > 0 ? 0.2 : 1) : 0, 14, delta);
    if (t >= INTRO.end) finishIntro();
  };
  const finishIntro = () => {
    landed(true);
    uniforms.uAssemble.value = 1000;
    stations.settle(1000);
    platforms.marks.visible = true;
    car.assemble(1000);
    if (!ignited) sound.ignite();
    ignited = true;
    lights = 1;
    follow = state.heading;
    setMode("drive");
  };

  const beginPark = (id: StationId) => {
    shot = null;
    warmId = heldId = null;
    settled = 0;
    fresh = false;
    visiting = id;
    parked = 0;
    parkFrom.x = state.x;
    parkFrom.z = state.z;
    parkFrom.heading = state.heading;
    setMode("visit");
    options.onArrive(id);
  };
  const park = (delta: number) => {
    if (!visiting || parked >= 1) {
      state.speed = state.vx = state.vz = state.slip = 0;
      return;
    }
    const spot = parkingSpot(stationById(visiting));
    parked = Math.min(1, parked + delta / 1.5);
    const t = THREE.MathUtils.smootherstep(parked, 0, 1);
    const [px, pz] = [state.x, state.z];
    // Face whichever way along the road is nearer.
    const turn = angleTo(parkFrom.heading, spot.heading);
    const way = Math.abs(turn) > Math.PI / 2 && visiting !== "arrival" ? angleTo(parkFrom.heading, spot.heading + Math.PI) : turn;
    state.x = THREE.MathUtils.lerp(parkFrom.x, spot.x, t);
    state.z = THREE.MathUtils.lerp(parkFrom.z, spot.z, t);
    state.heading = parkFrom.heading + way * t;
    state.speed = delta ? Math.hypot(state.x - px, state.z - pz) / delta : 0;
    state.steer = way * 0.6 * (1 - t);
    rest(state, delta);
  };

  const pointAlong = (distance: number) => {
    let left = distance;
    for (let i = 1; i < route.length; i++) {
      const step = Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
      if (left <= step) {
        const t = step ? left / step : 0;
        return { x: route[i - 1].x + (route[i].x - route[i - 1].x) * t, z: route[i - 1].z + (route[i].z - route[i - 1].z) * t, end: false };
      }
      left -= step;
    }
    const last = route[route.length - 1];
    return { x: last.x, z: last.z, end: true };
  };
  const autopilot = (delta: number) => {
    if (!destination) return;
    const target = stationById(destination);
    const away = Math.hypot(target.x - state.x, target.z - state.z);
    travelSpeed = THREE.MathUtils.damp(travelSpeed, away < 26 ? Math.max(5, away * 0.8) : 24, 1.6, delta);
    travelled += travelSpeed * delta;
    const at = pointAlong(travelled);
    const next = pointAlong(travelled + 4.5);
    const heading = next.end && at.end ? state.heading : Math.atan2(next.x - at.x, next.z - at.z);
    const turn = angleTo(state.heading, heading);
    state.heading += turn * ease(6, delta);
    state.steer = THREE.MathUtils.damp(state.steer, THREE.MathUtils.clamp(turn * 2.4, -1, 1), 8, delta);
    state.x = at.x;
    state.z = at.z;
    state.speed = travelSpeed;
    state.vx = Math.sin(state.heading) * travelSpeed;
    state.vz = Math.cos(state.heading) * travelSpeed;
    state.slip = 0;
    rest(state, delta);
    if (at.end || away < 2.5) {
      const id = destination;
      destination = null;
      beginPark(id);
    }
  };

  let frames = 0;
  let spent = 0;
  let slow = 0;
  let trial: { ratio: number; each: number } | null = null;
  let settledRatio = false;
  const FLOOR = 0.8;
  const adapt = (seconds: number) => {
    // Give up sharpness before smoothness, but only if that really helps: where the slow part is the
    // number of shapes and not of pixels, a softer picture is just a worse one, so it is put back.
    if (seconds > 0.12 || settledRatio || mode === "intro") return;
    frames++;
    spent += seconds;
    if (spent < 0.8) return;
    const each = spent / frames;
    frames = spent = 0;
    if (trial) {
      if (each > trial.each * 0.88) {
        ratio = trial.ratio;
        settledRatio = true;
        resize();
      }
      trial = null;
      return;
    }
    slow = each > 1 / 50 ? slow + 1 : 0;
    if (slow < 2 || ratio <= FLOOR) return;
    slow = 0;
    trial = { ratio, each };
    ratio = Math.max(FLOOR, ratio * 0.8);
    resize();
  };

  const jolt = new THREE.Vector3();
  const falls = stationById("ledge");
  let last = 0;
  let spare = 0;
  let rush = 0;
  const frame = (now: number) => {
    const raw = last ? (now - last) / 1000 : 0;
    last = now;
    const delta = Math.min(raw, 0.05);
    clock += delta;
    uniforms.uTime.value += delta;

    if (mode === "intro") intro(delta);
    else if (mode === "drive") {
      readInput();
      spare += delta;
      while (spare >= 1 / 120) {
        spare -= 1 / 120;
        Object.assign(before, real);
        const impact = stepCar(real, input, 1 / 120);
        if (impact > 2.5) {
          sound.hit(impact);
          // Only a real knock moves the camera; sliding along a kerb does not.
          if (!calm && impact > 7) shake = Math.max(shake, Math.min(0.3, impact * 0.018));
        }
      }
      between(spare * 120);
      const here = stationAt(state.x, state.z)?.id ?? null;
      if (here !== near) {
        near = here;
        fresh = true;
        options.onNear(here);
      }
      if (Math.abs(real.speed) > 6 && here) fresh = true;
      settled = here && here !== "arrival" && fresh && Math.abs(real.speed) < 1.6 && input.throttle <= 0 && !input.steer ? settled + delta : 0;
      if (settled > 0.35 && here) beginPark(here);
    } else if (mode === "travel") {
      readInput();
      if (input.throttle || input.steer) {
        destination = null;
        setMode("drive");
      } else autopilot(delta);
    } else if (mode === "visit") park(delta);

    if (mode === "drive" || mode === "travel") chase(delta);
    else if (mode === "visit" && visiting) viewStation(visiting, delta);
    else if (leaving) {
      leaving.time += delta;
      const t = Math.min(1, leaving.time / (calm ? 0.01 : 2.1));
      wantEye.set(leaving.from.x * (1 - t), THREE.MathUtils.lerp(leaving.from.y, SHAFT.top - 12, t * t * t), leaving.from.z * (1 - t));
      eye.copy(wantEye);
      gaze.lerp(wantGaze.set(0, SHAFT.top + 10, 0.01), ease(4, delta));
      if (t >= 1) leaving.done();
    }

    if (mode !== "drive") {
      Object.assign(real, state);
      Object.assign(before, state);
      spare = 0;
    }
    const driving = mode === "drive" || mode === "travel";
    const throttle = mode === "drive" ? input.throttle : mode === "travel" ? 0.45 : 0;
    const braking = driving && ((input.throttle < 0 && state.speed > 0.5) || input.handbrake);
    car.update(state, delta, braking, lights);
    sound.drive(state, throttle, input.boost, delta);
    sound.water(Math.max(0, 1 - Math.hypot(state.x - falls.x, state.z - falls.z) / 60) ** 2);
    for (const exhibit of stations.exhibits.values()) exhibit.update?.(delta, uniforms.uTime.value);

    glowAt[TAIL_GLOW].set(car.tail.x, car.tail.y, car.tail.z, 9);
    glowColor[TAIL_GLOW].set(PALETTE.red).multiplyScalar((braking ? 0.9 : 0.35) * lights);
    glowAt[FILL_GLOW].set(state.x, state.y + 5, state.z, 16);
    glowColor[FILL_GLOW].set("#9dbbd9").multiplyScalar(0.3);
    uniforms.uHeadAt.value.set(state.x + Math.sin(state.heading) * 1.4, state.y + 0.85, state.z + Math.cos(state.heading) * 1.4, lights);
    uniforms.uHeadTo.value.set(Math.sin(state.heading), -0.1, Math.cos(state.heading)).normalize();
    uniforms.uCarShade.value.set(state.x + Math.sin(state.heading) * 0.1, state.z + Math.cos(state.heading) * 0.1, state.heading, mode === "intro" && !ignited ? 0 : 0.93);

    shake *= 1 - ease(5, delta);
    camera.position.copy(eye);
    if (shake > 0.004) camera.position.add(jolt.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(shake * 0.5));
    if (mode !== "intro" && mode !== "leaving") camera.position.y = Math.max(camera.position.y, groundHeight(camera.position.x, camera.position.z) - 1.5);
    camera.lookAt(gaze);
    shown.right += ((mode === "visit" ? inset.right : 0) - shown.right) * ease(4, delta);
    shown.bottom += ((mode === "visit" ? inset.bottom : 0) - shown.bottom) * ease(4, delta);
    camera.fov = zoom;
    if (Math.abs(shown.right) > 1 || shown.bottom > 1) camera.setViewOffset(width, height, shown.right / 2, shown.bottom / 2, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();

    telemetry.x = state.x;
    telemetry.z = state.z;
    telemetry.heading = state.heading;
    telemetry.speed = Math.abs(state.speed);
    rush += ((driving ? THREE.MathUtils.clamp((Math.abs(state.speed) - 23.4) / 4, 0, 1) : mode === "intro" && clock < 1.9 && !calm ? 0.9 : 0) - rush) * ease(6, delta);
    for (const { mesh, x, z } of small) mesh.visible = Math.hypot(x - camera.position.x, z - camera.position.z) < 58;
    noir.render(scene, camera, calm || rush < 0.02 ? 0 : rush);
    if (raw > 0 && raw < 0.2) adapt(raw);
  };

  const onLost = (event: Event) => {
    event.preventDefault();
    options.onLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  // Build every shader and draw one full frame now, so nothing stutters on the way down.
  uniforms.uAssemble.value = 1000;
  stations.settle(1000);
  car.update(state, 0, false, 1);
  chase(0, true);
  camera.position.copy(eye);
  camera.lookAt(gaze);
  // Compiled for the buffer it will really be drawn into; for the screen it would all be done twice.
  renderer.setRenderTarget(noir.target);
  await renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  const eclipse = castMoon(renderer, scene, Math.min(settings.moon, renderer.capabilities.maxTextureSize));
  noir.render(scene, camera, 0);
  await Promise.race([Promise.allSettled(pictures), new Promise((resolve) => setTimeout(resolve, 2500))]);
  scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      if (material instanceof THREE.MeshBasicMaterial && material.map?.image) renderer.initTexture(material.map);
    }
  });

  const den: Den = {
    telemetry,
    touch,
    begin() {
      clock = 0;
      if (calm) finishIntro();
      else {
        lights = 0;
        ignited = false;
        flight.getPoint(0, eye);
        flightGaze.getPoint(0, gaze);
        zoom = 78;
        uniforms.uAssemble.value = -10;
        landed(false);
        car.assemble(-1);
        setMode("intro");
        sound.whoosh();
      }
      renderer.setAnimationLoop(frame);
    },
    skip() {
      if (mode !== "intro") return;
      finishIntro();
      chase(0, true);
    },
    visit(id) {
      if (mode === "drive" || mode === "travel") beginPark(id);
    },
    resume() {
      if (mode !== "visit") return;
      stations.exhibits.get(visiting!)?.over?.(null);
      visiting = null;
      fresh = false;
      follow = state.heading;
      orbit.yaw = orbit.pitch = 0;
      state.vx = state.vz = 0;
      setMode("drive");
    },
    travel(id) {
      if (mode !== "drive" && mode !== "visit" && mode !== "travel") return;
      visiting = null;
      const raw = routeTo(state.x, state.z, id);
      if (raw.length < 3) {
        setMode("drive");
        beginPark(id);
        return;
      }
      // Average the corners away, from where the car is now.
      const path = [{ x: state.x, y: state.y, z: state.z }, ...raw];
      route = path.map((_, i) => {
        const reach = Math.min(5, i, path.length - 1 - i);
        const slice = path.slice(i - reach, i + reach + 1);
        return { x: slice.reduce((sum, p) => sum + p.x, 0) / slice.length, z: slice.reduce((sum, p) => sum + p.z, 0) / slice.length, y: 0 };
      });
      travelled = 0;
      travelSpeed = Math.max(3, Math.abs(state.speed));
      destination = id;
      near = null;
      options.onNear(null);
      setMode("travel");
    },
    act(id, action) {
      stations.exhibits.get(id)?.act?.(action);
    },
    shot(next) {
      shot = next;
    },
    point,
    inset(right, bottom) {
      inset.right = right;
      inset.bottom = bottom;
    },
    look(dx, dy) {
      orbit.idle = 0;
      orbit.yaw = THREE.MathUtils.clamp(orbit.yaw - dx * 0.005, -2.9, 2.9);
      orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + dy * 0.004, -0.2, 0.75);
    },
    leave() {
      return new Promise((done) => {
        leaving = { from: eye.clone(), time: 0, done };
        setMode("leaving");
        sound.whoosh();
      });
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      renderer.setAnimationLoop(null);
      watcher.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      canvas.removeEventListener("webglcontextlost", onLost);
      const seen = new Set<{ dispose(): void }>();
      for (const top of [scene, props, carModel]) {
        top.traverse((node) => {
          if (!(node instanceof THREE.Mesh || node instanceof THREE.Points)) return;
          seen.add(node.geometry);
          for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
            seen.add(material);
            if (material instanceof InkMaterial && material.look.map) seen.add(material.look.map);
            for (const value of Object.values(material)) if (value instanceof THREE.Texture) seen.add(value);
          }
        });
      }
      seen.forEach((thing) => thing.dispose());
      cave.dispose();
      eclipse();
      noir.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
  return den;
}
