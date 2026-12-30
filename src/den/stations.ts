import * as THREE from "three";
import { PROFILE_LINKS } from "@/data/contact";
import { SOLACE } from "@/data/projects";
import { SKILL_GROUPS } from "@/data/skills";
import { techFor } from "@/data/tech";
import { lightCone, seeded } from "./cave";
import { Kit, place } from "./kit";
import { STATIONS, toWorld, type Station, type StationId } from "./layout";
import { glowMaterial, InkMaterial, inkFrom, PALETTE, prepare, type Materials } from "./materials";
import { letterGeometry, letterWidth, textTexture, type TextLine } from "./text";

/** What a visitor can do at a station. The panels send these; the exhibits act them out. */
export type DenAction =
  | { type: "convert"; from: string; to: string }
  | { type: "escrow"; stage: EscrowStage }
  | { type: "refuse" }
  | { type: "task"; id: number; column: number }
  | { type: "cipher"; plain: string; sealed: string }
  | { type: "skill"; name: string | null; projects: readonly string[] }
  | { type: "aim"; link: number | null }
  /** The line being typed, before it is sealed. */
  | { type: "draft"; text: string };

/** What a visitor did to a thing itself. The scene on screen decides what comes of it. */
export type DenTouchEvent =
  | { type: "press" }
  | { type: "next" }
  | { type: "turned" }
  | { type: "task"; id: number; column: number }
  | { type: "skill"; name: string }
  | { type: "hover"; name: string | null }
  | { type: "record"; index: number }
  | { type: "aim"; link: number }
  | { type: "open"; link: number };

export type EscrowStage = "empty" | "held" | "closed" | "released";

export type Exhibit = {
  update?(delta: number, time: number): void;
  act?(action: DenAction): void;
  /** Things that can be touched. `at` is in the station's own axes. */
  hot?: { object: THREE.Object3D; id: number }[];
  over?(id: number | null): void;
  down?(id: number, at: THREE.Vector3): void;
  /** While held: the pointer, on the upright plane the touch began in. */
  drag?(at: THREE.Vector3): void;
  up?(at: THREE.Vector3, moved: boolean): void;
};

type Context = {
  station: Station;
  kit: Kit;
  /** Moving things, in the station's own axes. */
  live: THREE.Group;
  /** Things that may be anywhere in the cave. */
  world: THREE.Group;
  props: THREE.Object3D;
  picture: (src: string) => THREE.Material;
  materials: Materials;
  tell: (event: DenTouchEvent) => void;
};

type Vec = [number, number, number];

/** An unseen box to catch the pointer, where the thing itself is merged into the station. */
function catcher(parent: THREE.Object3D, position: Vec, size: Vec, turn = 0) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial());
  box.position.set(...position);
  box.rotation.y = turn;
  box.visible = false;
  parent.add(box);
  return box;
}
const TURNED: Vec = [0, Math.PI, 0];
const damp = (from: number, to: number, rate: number, delta: number) => THREE.MathUtils.lerp(to, from, Math.exp(-rate * delta));

// Built from `x` right to left: seen from the road, a station's +x is on the visitor's left.

function prop({ kit, props }: Context, name: string, position: Vec, turn = 0, scale = 1, only?: string) {
  const found = props.getObjectByName(name);
  if (!found) return;
  // Measure the model on its own, wherever it sits in the pack.
  const model = found.clone(true);
  if (only) for (const child of [...model.children]) if (!child.name.includes(only)) model.remove(child);
  model.position.set(0, 0, 0);
  kit.model(model, place(position, [0, turn, 0], scale));
}

/** A screen in a steel frame, tilted a little toward the road. */
function screen(context: Context, face: THREE.Material, position: Vec, width: number, height: number, turn = 0, tilt = 0) {
  const { kit } = context;
  const at = place(position, [tilt, Math.PI + turn, 0]);
  const part = (geometry: THREE.BufferGeometry, material: Parameters<Kit["add"]>[1], z: number) =>
    kit.add(geometry, material, new THREE.Matrix4().multiplyMatrices(at, place([0, 0, z])), delay);
  const delay = 1.4 + Math.abs(Math.sin(position[0] * 7.7)) * 1.4;
  part(new THREE.BoxGeometry(width + 0.22, height + 0.22, 0.16), "steel", -0.1);
  part(new THREE.BoxGeometry(width * 0.5, height * 0.4, 0.2), "black", -0.24);
  part(new THREE.PlaneGeometry(width, height), face, 0.002);
}

const lettering = (lines: readonly TextLine[], width: number, height: number, options?: Parameters<typeof textTexture>[3]) =>
  prepare(new THREE.MeshBasicMaterial({ map: textTexture(lines, width, height, options), transparent: !options?.background, alphaTest: options?.background ? 0 : 0.35 }));

/** The frame every station shares: a gantry, its name in lights, and a lamp. */
function gantry(context: Context, glow: "cold" | "red" | "warm" | "green" | "gold" | "amber", color: string, half = 7.4) {
  const { kit, station, live } = context;
  for (const x of [-half, half]) {
    kit.box("steel", [0.42, 7.4, 0.42], [x, 3.7, 9.4]);
    kit.box("plate", [0.9, 0.5, 0.9], [x, 0.25, 9.4]);
    kit.box(glow, [0.05, 4.6, 0.05], [x + (x < 0 ? 0.24 : -0.24), 3.6, 9.18]);
  }
  kit.box("steel", [half * 2 + 0.8, 0.5, 0.5], [0, 7.3, 9.4]);
  kit.box("steel", [half * 2 + 0.4, 0.16, 0.3], [0, 6.62, 9.4]);
  for (let i = 0; i * 1.4 < half * 2; i++) kit.box("steel", [0.09, 0.95, 0.09], [i * 1.4 - half + 0.7, 6.95, 9.4], [0, 0, i % 2 ? 0.85 : -0.85]);
  const name = lettering([{ text: station.name, size: 190, font: "display", color }], 1024, 230, { align: "center", padding: 20 });
  name.color.multiplyScalar(1.5);
  kit.add(new THREE.PlaneGeometry(7.6, 1.7), name, place([0, 8.4, 9.2], TURNED), 2.4);
  for (const x of [1 - half, half - 1]) {
    prop(context, "hanging_industrial_lamp", [x, 6.6, 8.9], x, 1);
    kit.add(new THREE.SphereGeometry(0.13, 12, 10).scale(1, 0.7, 1), glow === "red" ? "warm" : glow, place([x, 5.32, 8.9]), 3);
    const cone = lightCone(color === "#ff5a5f" ? PALETTE.warm : color, 0.1, 0.12, 2, 5.2);
    cone.position.set(x, 5.3, 8.9);
    live.add(cone);
  }
}

function arrival(context: Context): Exhibit {
  const { kit, picture } = context;
  // The name, in standing steel letters with a red strip behind their feet.
  const tall = 3.1;
  const polished = new InkMaterial({ lit: "#ffffff", shade: "#c9cbcd" });
  const haze = prepare(new THREE.MeshBasicMaterial({ map: redHaze(), transparent: true, depthWrite: false }));
  kit.add(new THREE.PlaneGeometry(17, 8.4), haze, place([0, 3, 15.6], TURNED), 3.2);
  ["ADITYA", "SHARMA"].forEach((word, row) => {
    const width = [...word].reduce((sum, letter) => sum + letterWidth(letter) + 0.03, 0) * tall;
    let x = width / 2;
    [...word].forEach((letter, i) => {
      const wide = letterWidth(letter) * tall;
      const y = row ? 0.35 : 2.85;
      kit.add(letterGeometry(letter, 0.14), polished, place([x, y, 14.6 - row * 0.1], TURNED, tall), 2.2 + row * 0.5 + i * 0.16);
      x -= wide + 0.03 * tall;
    });
  });
  kit.box("plate", [13.6, 0.35, 1.5], [0, 0.17, 14.7]);
  kit.box("red", [13, 0.07, 0.07], [0, 0.4, 15.15]);
  kit.box("red", [13, 0.05, 0.05], [0, 0.38, 14.0]);

  // The desk on one side, the bench on the other: clear of all four ways out.
  prop(context, "metal_office_desk", [15.8, 0, 0.4], Math.PI / 2, 1.15);
  prop(context, "classic_laptop", [15.8, 0.9, 0.4], -Math.PI / 2, 1);
  prop(context, "mid_century_lounge_chair", [14.1, 0, 0.7], 1.3, 1);
  prop(context, "industrial_pipe_lamp", [15.8, 0.9, 1.3], 1, 1.4);
  screen(context, picture("/images/about-portrait.webp"), [17.4, 2.6, 0.4], 2.1, 2.7, Math.PI / 2);
  prop(context, "overhead_crane", [0, 17, 3], 0, 1.9);

  // The mark the car arrives on: a steel ring let into the floor, and a red one inside it.
  const flat = (radius: number, tube: number) => new THREE.TorusGeometry(radius, tube, 8, 96).rotateX(Math.PI / 2).scale(1, 0.4, 1);
  kit.add(flat(3.62, 0.07), "steel", place([0, 0.01, 0]), 1.2);
  kit.add(flat(3.45, 0.035), "red", place([0, 0.02, 0]), 1.5);
  return {};
}

function solace(context: Context): Exhibit {
  const { kit, live, picture, materials } = context;
  gantry(context, "red", "#ff5a5f");
  kit.cylinder("concrete", 3.5, 3.8, 0.36, [0, 0.18, 9.2], [0, 0, 0], 48);
  kit.cylinder("warm", 3.54, 3.54, 0.04, [0, 0.3, 9.2], [0, 0, 0], 48);
  prop(context, "mid_century_lounge_chair", [-1.5, 0.36, 9.6], 2.5, 1.05);
  prop(context, "metal_stool_01", [0.4, 0.36, 9.2], 0, 1);
  prop(context, "binder_notebook", [0.4, 1.24, 9.2], 0.4, 1.3);
  prop(context, "wooden_lantern_01", [1.7, 0.36, 8.4], 0.5, 1.5);
  screen(context, picture("/projects/solace/dashboard.webp"), [4.7, 3.2, 10.6], 4.2, 2.62, 0.3);
  screen(context, picture("/projects/solace/patterns.webp"), [-4.7, 3.2, 10.6], 3.8, 2.62, -0.3);

  // Lanterns at different heights, each with a small flame of its own.
  const random = seeded(12);
  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 11; i++) {
    const x = (random() - 0.5) * 3.6;
    const y = 3.4 + random() * 2.3;
    const z = 8.2 + random() * 2.6;
    prop(context, "wooden_lantern_01", [x, y, z], random() * 6, 1);
    kit.box("black", [0.015, 6.7 - y, 0.015], [x, y + 0.5 + (6.7 - y) / 2, z]);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8).scale(1, 1.7, 1), materials.plain.warm);
    flame.position.set(x, y + 0.2, z);
    flames.push(flame);
    live.add(flame);
  }

  // Mood over a month, as a ribbon of light behind the seat.
  const points = Array.from({ length: 30 }, (_, i) => new THREE.Vector3(5.6 - i * 0.386, 5.2 + Math.sin(i * 0.72) * 0.34 + Math.sin(i * 0.31 + 1) * 0.42, 11.9));
  kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 160, 0.03, 6), "red", undefined, 2.8);

  // Currently building: one pylon per phase, lit when it is done.
  prop(context, "modular_fire_escape", [-10.2, 0.2, 8.4], 2.3, 0.62);
  prop(context, "flood_lights", [10.4, 0, 7.6], -2.4, 1);
  SOLACE.phases.forEach((phase, i) => {
    const angle = -1.02 - i * 0.135;
    const x = Math.sin(angle) * 12.6;
    const z = Math.cos(angle) * 12.6 - 0.4;
    kit.box("concrete", [0.62, 1.5, 0.62], [x, 0.75, z], [0, angle, 0]);
    kit.box(phase.done ? "red" : "dim", [0.4, 0.07, 0.4], [x, 1.56, z], [0, angle, 0]);
    const label = lettering([{ text: String(phase.number), size: 150, font: "display", color: phase.done ? "#ff5a5f" : "#6f7a86" }], 128, 180, { align: "center", padding: 10 });
    kit.add(new THREE.PlaneGeometry(0.42, 0.6), label, place([x - Math.sin(angle) * 0.32, 0.85, z - Math.cos(angle) * 0.32], [0, angle + Math.PI, 0]));
  });

  // What is written in the journal rises off the page and turns into cipher text.
  const page = prepare(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), page);
  sheet.rotation.y = Math.PI;
  live.add(sheet);
  let age = 100;
  let shown = "";
  let words = { plain: "", sealed: "" };
  let draft = "";
  const write = (text: string, color: string) => {
    if (text === shown) return;
    shown = text;
    page.map?.dispose();
    page.map = textTexture([{ text, size: 54, color, gap: 1.3 }], 1024, 256, { align: "center" });
    page.needsUpdate = true;
  };
  return {
    act(action) {
      if (action.type === "draft") {
        draft = action.text;
        if (draft) age = 100;
      }
      if (action.type !== "cipher") return;
      draft = "";
      words = { plain: action.plain, sealed: action.sealed.slice(0, 34) };
      age = 0;
    },
    update(delta, time) {
      flames.forEach((flame, i) => flame.scale.setScalar(0.85 + Math.sin(time * 7 + i * 2.1) * 0.1 + Math.sin(time * 17 + i) * 0.07));
      if (draft) {
        // Appears over the notebook as it is typed.
        write(draft, "#ffe3c4");
        sheet.position.set(0.3, 1.85, 8.2);
        page.opacity = damp(page.opacity, 1, 9, delta);
        return;
      }
      if (age > 7) {
        page.opacity = damp(page.opacity, 0, 5, delta);
        return;
      }
      age += delta;
      // Letter by letter, from the left.
      const done = Math.floor(THREE.MathUtils.clamp((age - 0.7) / 1.6, 0, 1) * words.plain.length);
      const sealed = words.sealed.slice(0, words.plain.length);
      write(age > 2.4 ? words.sealed : sealed.slice(0, done) + words.plain.slice(done), done ? "#ff8a8e" : "#ffe3c4");
      sheet.position.set(0.3, 1.75 + Math.min(1, age / 2) * 0.75, 8.2);
      page.opacity = Math.min(1, age * 3) * (1 - THREE.MathUtils.smoothstep(age, 6, 7));
    },
  };
}

function recaster(context: Context): Exhibit {
  const { kit, live, picture, materials } = context;
  gantry(context, "green", "#4fc29b");
  // The machine: files go in on the left and come out on the right.
  kit.box("plate", [4.4, 2.5, 2.3], [0, 1.75, 9.4]);
  kit.box("steel", [4.7, 0.3, 2.6], [0, 3.1, 9.4]);
  kit.box("steel", [4.7, 0.5, 2.6], [0, 0.25, 9.4]);
  kit.box("black", [3, 1.1, 0.08], [0, 2.1, 8.22]);
  for (const x of [-2.24, 2.24]) kit.box("black", [0.06, 0.95, 1.3], [x, 1.62, 9.1]);
  for (const x of [-1.9, 1.9]) kit.box("green", [0.05, 2.1, 0.05], [x, 1.8, 8.23]);
  for (const side of [-1, 1]) {
    kit.box("steel", [4.6, 0.16, 1.5], [side * 4.6, 1.02, 9.1]);
    kit.box("black", [4.6, 0.02, 1.24], [side * 4.6, 1.115, 9.1]);
    for (const x of [2.9, 6.4]) kit.box("steel", [0.14, 1, 1.2], [side * x, 0.5, 9.1]);
    for (let i = 0; i < 9; i++) kit.cylinder("steel", 0.07, 0.07, 1.42, [side * (2.6 + i * 0.5), 1.02, 9.1], [Math.PI / 2, 0, 0], 10);
  }
  prop(context, "modular_industrial_pipes_01", [1, 4.2, 9.6], 0, 1.1);
  prop(context, "drill_press_01", [9.7, 1, 9], 2.6, 1.5);
  prop(context, "industrial_storage_cart", [9.7, 0, 9], 2.6, 0.75);
  prop(context, "tool_cart", [-9.8, 0, 8.6], -2.4, 1.1);
  prop(context, "metal_toolbox", [-9.8, 1.06, 8.6], -2.2, 1.1);
  screen(context, picture("/projects/recaster/site-hero-v11.webp"), [4.8, 4.2, 10.9], 4, 2.5, 0.25);
  screen(context, picture("/projects/recaster/demo-pick-v11.webp"), [-4.8, 4.2, 10.9], 3.5, 2.5, -0.25);

  // The key the app is built around.
  kit.box("concrete", [3.6, 0.5, 1.9], [0, 0.25, 7.1]);
  const key = new THREE.Group();
  key.position.set(0, 0.5, 7);
  key.rotation.x = -0.3;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.42, 1.25), materials.plain.black);
  const face = lettering([{ text: "Shift", size: 150, font: "display", color: "#4fc29b" }], 512, 220, { align: "center", padding: 34 });
  face.color.multiplyScalar(2);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.03).rotateX(-Math.PI / 2).rotateY(Math.PI), face);
  label.position.y = 0.215;
  const lip = new THREE.Mesh(new THREE.BoxGeometry(3, 0.03, 1.35), materials.plain.green);
  lip.position.y = -0.24;
  key.add(cap, label, lip);
  live.add(key);

  const file = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.2, 0.08), new InkMaterial({ lit: "#f4f4f1" }));
  const tag = prepare(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.2), tag);
  front.position.z = -0.045;
  front.rotation.y = Math.PI;
  file.add(paper, front);
  live.add(file);
  const mark = (text: string) => {
    tag.map?.dispose();
    tag.map = textTexture([{ text, size: 120, font: "display", color: "#0b0d10" }], 256, 324, { align: "center", padding: 96 });
    tag.needsUpdate = true;
  };
  let job = { from: "MOV", to: "MP4" };
  let age = 100;
  mark(job.from);
  let warm: number | null = null;
  return {
    hot: [{ object: key, id: 0 }, { object: file, id: 1 }],
    over(id) {
      warm = id;
    },
    down(id) {
      context.tell({ type: id ? "next" : "press" });
    },
    act(action) {
      if (action.type === "draft") {
        // The next file waits on the belt.
        job = { ...job, from: action.text };
        age = 100;
        mark(job.from);
      }
      if (action.type !== "convert") return;
      job = action;
      age = 0;
      mark(job.from);
    },
    update(delta) {
      const before = age;
      age += delta;
      if (before < 1.7 && age >= 1.7) mark(job.to);
      const t = THREE.MathUtils.clamp(age / 3.4, 0, 1);
      const x = age > 90 ? 5.2 : 5.6 - THREE.MathUtils.smootherstep(t, 0, 1) * 11.2;
      const busy = age < 3.4;
      file.position.set(x, 1.75 + (busy ? Math.abs(Math.sin(age * 16)) * 0.02 : 0), 9.1);
      file.visible = Math.abs(x) > 1.75;
      cap.position.y = damp(cap.position.y, busy && age < 0.9 ? -0.08 : warm === 0 ? 0.07 : 0, 18, delta);
      file.scale.setScalar(damp(file.scale.x, warm === 1 && !busy ? 1.15 : 1, 14, delta));
      label.position.y = cap.position.y + 0.215;
    },
  };
}

function lexium(context: Context): Exhibit {
  const { kit, live, picture, materials } = context;
  gantry(context, "gold", "#f4f4f1");
  // A vault set in concrete, with the round way in left open for the door.
  const wall = new THREE.Shape([[-3.6, -2.7], [3.6, -2.7], [3.6, 2.9], [-3.6, 2.9]].map(([x, y]) => new THREE.Vector2(x, y)));
  wall.holes.push(new THREE.Path().absarc(0, 0, 2.02, 0, Math.PI * 2, true));
  kit.add(new THREE.ExtrudeGeometry(wall, { depth: 1.5, bevelEnabled: false, curveSegments: 40 }), "concrete", place([0, 2.75, 9.4]), 1.2);
  kit.add(new THREE.TorusGeometry(2.12, 0.17, 12, 64), "steel", place([0, 2.75, 9.36]), 1.6);
  kit.add(new THREE.TorusGeometry(2.4, 0.03, 6, 64), "gold", place([0, 2.75, 9.36]), 1.9);
  kit.cylinder("plate", 2, 2, 0.1, [0, 2.75, 12.6], [Math.PI / 2, 0, 0], 48);
  kit.add(new THREE.CylinderGeometry(2, 2, 3.2, 48, 1, true).scale(-1, 1, 1), "plate", place([0, 2.75, 11], [Math.PI / 2, 0, 0]), 1.4);
  kit.box("steel", [2.9, 0.1, 2.4], [0, 1.32, 11.2]);
  const random = seeded(8);
  const bullion = new InkMaterial({ lit: PALETTE.gold, shade: "#2a1c04" });
  for (let layer = 0; layer < 4; layer++) {
    for (let i = 0; i < 5 - layer; i++) {
      kit.add(new THREE.CylinderGeometry(0.1, 0.16, 0.9, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1.4, 0.8, 1), bullion, place([(i - (4 - layer) / 2) * 0.42, 1.48 + layer * 0.2, 11 + random() * 0.05]), 2.6 + layer * 0.12);
    }
  }
  screen(context, picture("/projects/lexium/home-20261210.webp"), [5.4, 3.5, 10.4], 3.3, 1.65, 0.3);
  screen(context, picture("/projects/lexium/admin-escrow-20261210.webp"), [-5.4, 3.5, 10.4], 3.3, 1.48, -0.3);
  prop(context, "vintage_wooden_drawer_01", [9.6, 0, 8.6], 2.5, 1.1);
  prop(context, "security_camera_01", [3.2, 5.9, 9.2], 2.7, 1.3);
  prop(context, "industrial_wall_lamp", [-3.1, 5, 9.36], Math.PI, 1.3);
  prop(context, "metal_office_desk", [-9.6, 0, 8.4], -2.5, 1.05);
  prop(context, "industrial_pipe_lamp", [-9.9, 0.84, 8.6], 1, 1.3);

  const hinge = new THREE.Group();
  hinge.position.set(2.15, 2.75, 9.3);
  const door = new THREE.Group();
  door.position.x = -2.15;
  const slabDoor = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 1.9, 0.6, 56).rotateX(Math.PI / 2), materials.plain.steel);
  door.add(slabDoor);
  const bolts: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 12).rotateZ(Math.PI / 2 + angle), materials.plain.plate);
    bolt.userData.angle = angle;
    bolts.push(bolt);
    door.add(bolt);
  }
  const wheel = new THREE.Group();
  wheel.position.z = -0.45;
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 10, 40), materials.plain.plate));
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8).translate(0, 0.31, 0), materials.plain.plate);
    spoke.rotation.z = (i / 5) * Math.PI * 2;
    wheel.add(spoke);
  }
  const eye = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.025, 6, 64), glowMaterial(PALETTE.gold, 1));
  eye.position.z = -0.31;
  door.add(wheel, eye);
  hinge.add(door);
  live.add(hinge);

  let stage: EscrowStage = "empty";
  let shake = 0;
  let open = 0;
  // The wheel can be turned by hand while the door is shut.
  let turned = 0;
  let grip: number | null = null;
  const angleAt = (at: THREE.Vector3) => Math.atan2(at.y - 2.75, at.x);
  const colors: Record<EscrowStage, THREE.Color> = {
    empty: new THREE.Color("#3a4048"),
    held: new THREE.Color(PALETTE.red).multiplyScalar(3),
    closed: new THREE.Color(PALETTE.gold).multiplyScalar(3),
    released: new THREE.Color(PALETTE.green).multiplyScalar(3),
  };
  return {
    hot: [{ object: catcher(live, [0, 2.75, 8.75], [2.6, 2.6, 0.3]), id: 0 }],
    down(_, at) {
      if (stage === "held" || stage === "closed") grip = angleAt(at);
    },
    drag(at) {
      if (grip === null) return;
      const now = angleAt(at);
      turned += Math.atan2(Math.sin(now - grip), Math.cos(now - grip));
      grip = now;
      // It gives a little, then the bolts hold. Once the case is closed it comes all the way round.
      if (Math.abs(turned) < (stage === "closed" ? 2.4 : 0.5)) return;
      grip = null;
      context.tell({ type: "turned" });
    },
    up() {
      grip = null;
    },
    act(action) {
      if (action.type === "escrow") stage = action.stage;
      if (action.type === "refuse") shake = 1;
    },
    update(delta, time) {
      // Open while nothing is in it, shut while the fee is held, open again once it may go.
      const target = stage === "empty" ? 0.75 : stage === "released" ? 1 : 0;
      open = damp(open, target, 1.7, delta);
      shake = Math.max(0, shake - delta * 1.8);
      hinge.rotation.y = open * -1.75 + Math.sin(time * 60) * shake * 0.012;
      if (grip === null) turned = damp(turned, 0, 5, delta);
      wheel.rotation.z = turned + open * 7 + Math.sin(time * 24) * shake * 0.25;
      const out = THREE.MathUtils.clamp(1 - open * 6, 0, 1);
      for (const bolt of bolts) {
        const reach = 1.42 + out * 0.3;
        bolt.position.set(Math.cos(bolt.userData.angle) * reach, Math.sin(bolt.userData.angle) * reach, 0.05);
      }
      (eye.material as THREE.MeshBasicMaterial).color.lerp(shake > 0.02 ? colors.held : colors[stage], 1 - Math.exp(-8 * delta));
    },
  };
}

/** The four tasks on the Cursus board. Kept here so the panel and the wall always agree. */
export const DEMO_TASKS = ["Write the brief", "Fix the nav bug", "Review the rules", "Ship the release"] as const;
export const TASK_COLUMNS = ["To do", "In progress", "Complete"] as const;

function cursus(context: Context): Exhibit {
  const { kit, live, picture, materials } = context;
  gantry(context, "amber", "#e8a23a", 10.6);
  kit.box("steel", [10.4, 4.9, 0.3], [0, 3.35, 10.2]);
  // The moon only grazes the board, which would leave a ragged patch on it.
  kit.add(new THREE.BoxGeometry(10, 4.5, 0.06), new InkMaterial({ lit: "#4a515c", moon: 0 }), place([0, 3.35, 10.02]));
  for (const x of [-4.6, 4.6]) kit.box("steel", [0.3, 1.1, 0.9], [x, 0.5, 10.2]);
  TASK_COLUMNS.forEach((column, i) => {
    const x = 3.3 - i * 3.3;
    const title = lettering([{ text: column, size: 84, font: "display", color: "#e8a23a" }], 512, 128, { padding: 18 });
    kit.add(new THREE.PlaneGeometry(2.9, 0.72), title, place([x, 5.12, 9.97], TURNED), 2.2 + i * 0.1);
    kit.box("amber", [2.8, 0.03, 0.03], [x, 4.76, 9.97]);
    if (i) kit.box("dim", [0.02, 4, 0.02], [x + 1.65, 3.2, 9.97]);
  });
  screen(context, picture("/projects/cursus/dash-20261210.webp"), [7.75, 3.2, 9.6], 3.7, 2.31, 0.4);
  screen(context, picture("/projects/cursus/leaderboard-v2-20261210.webp"), [-7.75, 3.2, 9.6], 3.4, 2.28, -0.4);
  prop(context, "metal_office_desk", [10.6, 0, 6.4], 2.1, 1);
  prop(context, "vintage_radio_transceiver", [10.6, 0.8, 6.4], 2.1, 1.2);
  prop(context, "metal_stool_01", [9.5, 0, 5.6], 0, 0.9);
  prop(context, "barrel_03", [-10.8, 0, 6.2], 1, 1);
  prop(context, "wooden_crate_02", [-11.4, 0, 4.9], 0.6, 1.2);

  const columns = [0, 0, 1, 0];
  const cards = DEMO_TASKS.map((task, i) => {
    const card = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.72, 0.09), new InkMaterial({ lit: "#6b5a40", shade: "#17120a" }));
    const text = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), lettering([{ text: task, size: 52, color: "#f4ead9" }], 512, 128, { padding: 34 }));
    text.rotation.y = Math.PI;
    text.position.z = -0.05;
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.1), materials.plain.amber);
    flag.position.x = 1.35;
    card.add(body, text, flag);
    card.position.set(3.3 - columns[i] * 3.3, 4.2 - i * 0.86, 9.9);
    live.add(card);
    return card;
  });
  const points = prepare(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0, map: textTexture([{ text: "+10 XP", size: 170, font: "display", color: "#ffd18a" }], 512, 220, { align: "center" }) }));
  points.color.multiplyScalar(2);
  const award = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.03), points);
  award.rotation.y = Math.PI;
  live.add(award);
  let rise = 10;
  let held: number | null = null;
  let warm: number | null = null;
  const hold = new THREE.Vector3();
  const grab = new THREE.Vector3();
  return {
    hot: cards.map((object, id) => ({ object, id })),
    over(id) {
      warm = id;
    },
    down(id, at) {
      held = id;
      hold.copy(cards[id].position);
      grab.copy(at).sub(hold);
    },
    drag(at) {
      hold.copy(at).sub(grab);
    },
    up(_, moved) {
      if (held === null) return;
      const id = held;
      held = null;
      // A click moves it on by one; a drag drops it in the nearest column.
      const column = moved ? THREE.MathUtils.clamp(Math.round((3.3 - hold.x) / 3.3), 0, 2) : Math.min(2, columns[id] + 1);
      if (column !== columns[id]) context.tell({ type: "task", id, column });
    },
    act(action) {
      if (action.type !== "task") return;
      const finished = action.column === 2 && columns[action.id] !== 2;
      columns[action.id] = action.column;
      if (finished) {
        rise = 0;
        award.position.set(-3.3, 4.2 - action.id * 0.86, 9.3);
      }
    },
    update(delta) {
      cards.forEach((card, i) => {
        if (held === i) {
          card.position.x = damp(card.position.x, THREE.MathUtils.clamp(hold.x, -4, 4), 22, delta);
          card.position.y = damp(card.position.y, THREE.MathUtils.clamp(hold.y, 1.6, 4.6), 22, delta);
          card.position.z = damp(card.position.z, 9.3, 14, delta);
          card.rotation.z = damp(card.rotation.z, (hold.x - card.position.x) * 0.12, 10, delta);
          return;
        }
        card.scale.setScalar(damp(card.scale.x, warm === i ? 1.05 : 1, 14, delta));
        card.position.y = damp(card.position.y, 4.2 - i * 0.86, 9, delta);
        const x = 3.3 - columns[i] * 3.3;
        const gap = Math.abs(card.position.x - x);
        card.position.x = damp(card.position.x, x, 6, delta);
        // Lifts off the wall while it moves.
        card.position.z = damp(card.position.z, 9.9 - Math.min(0.55, gap * 0.4), 10, delta);
        card.rotation.z = damp(card.rotation.z, gap > 0.3 ? 0.05 : 0, 8, delta);
      });
      rise += delta;
      points.opacity = rise < 1.8 ? 1 - rise / 1.8 : 0;
      award.position.y += rise < 1.8 ? delta * 0.9 : 0;
    },
  };
}

function records(context: Context): Exhibit {
  const { kit } = context;
  gantry(context, "cold", "#dbe6f2");
  prop(context, "vintage_wooden_drawer_01", [1.1, 0, 9.4], Math.PI, 1.35);
  prop(context, "vintage_wooden_drawer_01", [-1.4, 0, 9.4], Math.PI, 1.35);
  prop(context, "industrial_pipe_lamp", [1.4, 1.47, 9.4], 0.4, 1.5);
  prop(context, "binder_notebook", [-1.2, 1.48, 9.2], 0.3, 1.4);
  prop(context, "vintage_spacecraft_instrument", [-2, 1.66, 9.6], 3, 1.3);
  const random = seeded(4);
  for (const x of [4.3, 5.7, -4.6, -6]) {
    prop(context, "worn_metal_rack", [x, 0, 10], Math.PI, 1.5);
    for (let shelf = 0; shelf < 4; shelf++) {
      for (let i = 0; i < 6; i++) {
        const height = 0.34 + random() * 0.16;
        kit.box(random() > 0.86 ? "red" : random() > 0.5 ? "black" : "steel", [0.09 + random() * 0.05, height, 0.5], [x + 0.5 - i * 0.19, 0.42 + shelf * 0.78 + height / 2, 10], [0, 0, (random() - 0.5) * 0.1]);
      }
    }
  }
  const board = (title: string, note: string, position: Vec, turn: number, color: string) =>
    screen(context, lettering([{ text: title, size: 104, font: "display", color, gap: 1 }, { text: note, size: 42, color: "#b8bdc5", gap: 1.35 }], 768, 480, { background: "#0b0d10", padding: 44 }), position, 3.4, 2.12, turn);
  board("Vanillakart", "Web Development Intern. Sep to Nov 2025.", [0, 4.3, 10.7], 0, "#dbe6f2");
  board("LeetCode", "Theme Studio. The Web Crawler theme, about 5k users at peak.", [4.5, 4.5, 10.5], 0.14, "#ff5a5f");
  board("Codeforces", "Theme Studio. Built with two friends.", [-4.5, 4.5, 10.5], -0.14, "#9ec5ff");

  // The webbed corner: an orb web strung between the post and the wall, and its owner.
  const web: THREE.Vector3[][] = [];
  const centre = new THREE.Vector3(9.4, 4.4, 5.8);
  const spokes = Array.from({ length: 11 }, (_, i) => (i / 11) * Math.PI * 2);
  const across = new THREE.Vector3(0.62, 0, -0.78);
  const point = (angle: number, r: number) => centre.clone().addScaledVector(across, Math.cos(angle) * r).add(new THREE.Vector3(0, Math.sin(angle) * r, 0));
  for (const angle of spokes) web.push([centre.clone(), point(angle, 2.1)]);
  for (let ring = 1; ring < 8; ring++) {
    web.push(spokes.concat(Math.PI * 2).flatMap((angle, i) => (i ? [point(angle - Math.PI / 11, ring * 0.25), point(angle, ring * 0.27)] : [point(angle, ring * 0.27)])));
  }
  for (const strand of web) kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strand, false, "catmullrom", 0), strand.length * 2, 0.01, 4), "dim");
  kit.box("black", [0.02, 1.7, 0.02], [9, 6.1, 6.3]);
  kit.add(new THREE.SphereGeometry(0.13, 12, 10).scale(1, 1.3, 1), "black", place([9, 5.2, 6.3]), 3);
  kit.add(new THREE.SphereGeometry(0.08, 12, 10), "red", place([9, 5.02, 6.3]), 3);
  for (let i = 0; i < 8; i++) kit.box("black", [0.34, 0.018, 0.018], [9 + (i % 2 ? 0.17 : -0.17), 5.05 + i * 0.045, 6.3], [0, 0, (i % 2 ? 1 : -1) * (0.7 - i * 0.18)], 3);
  prop(context, "security_camera_01", [-7, 5.6, 9.1], -2.6, 1.3);
  const boards = ([[0, 4.3, 10.7], [4.5, 4.5, 10.5], [-4.5, 4.5, 10.5]] as Vec[]).map((at, id) => ({ object: catcher(context.live, at, [3.6, 2.3, 0.3], [0, 0.14, -0.14][id]), id }));
  return {
    hot: boards,
    down(id) {
      context.tell({ type: "record", index: id });
    },
  };
}

function tools(context: Context): Exhibit {
  const { kit, live, world, station } = context;
  gantry(context, "cold", "#dbe6f2");
  kit.box("black", [13.2, 4.7, 0.2], [0, 3.85, 10.6]);
  kit.box("steel", [13.5, 0.14, 0.34], [0, 6.26, 10.55]);
  // Hung round the edge of the wall: the kind of tools that go blunt.
  const hung: [string, number, number, number][] = [
    ["pipe_wrench", 6.15, 5.3, 2.2], ["bolt_cutters_01", 6.15, 3.9, 1.6], ["adjustable_wrench", 6.15, 2.3, 2.8],
    ["cross_pein_hammer", -6.15, 5.4, 2.6], ["vintage_hand_drill", -6.15, 4, 1.8], ["pliers", -6.15, 2.7, 3.2], ["ratchet_wrench", -6.15, 1.95, 2.4],
  ];
  for (const [name, x, y, scale] of hung) prop(context, name, [x, y, 10.36], Math.PI, scale);
  kit.box("steel", [8.4, 0.12, 1.5], [0, 1.02, 9.6]);
  for (const x of [-3.9, 3.9]) kit.box("steel", [0.14, 1, 1.3], [x, 0.5, 9.6]);
  prop(context, "metal_toolbox", [2.6, 1.08, 9.6], 2.8, 1.3);
  prop(context, "circuit_board", [-0.4, 1.09, 9.4], 0.4, 1.4);
  prop(context, "vintage_spacecraft_instrument", [-2.8, 1.26, 9.7], 2.9, 1.3);
  prop(context, "metal_stool_01", [0.8, 0, 8.3], 0, 1);
  prop(context, "metal_tool_chest", [9.4, 0, 8.2], 2.4, 1.7);
  prop(context, "ladder_sectioned_01", [-9.2, 0, 9.4], 2.4, 1.7);
  prop(context, "old_tyre", [-10.6, 0.38, 7.2], 1.2, 1.25);

  // One plate per skill, carrying the same one-colour logos as the page.
  const plates = new Map<string, { plate: THREE.Mesh; material: THREE.MeshBasicMaterial; power: number }>();
  SKILL_GROUPS.forEach((group, column) => {
    const left = 4.3 - column * 2.87;
    const title = lettering([{ text: group.title, size: 64, font: "display", color: "#dbe6f2" }], 512, 96, { align: "center", padding: 14 });
    kit.add(new THREE.PlaneGeometry(2.6, 0.49), title, place([left, 5.86, 10.46], TURNED), 2);
    group.items.forEach((name, i) => {
      const material = prepare(new THREE.MeshBasicMaterial({ map: iconTexture(techFor(name)?.icons[0], name) }));
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.12), material);
      const wide = i % 3;
      plate.position.set(left + 0.9 - wide * 0.9, 5.08 - Math.floor(i / 3) * 0.95, 10.4);
      plate.rotation.y = Math.PI;
      plates.set(name, { plate, material, power: 0.6 });
      live.add(plate);
    });
  });

  // Beams over the projects that use the chosen tool, seen from anywhere in the cave.
  const beams = STATIONS.filter((s) => ["solace", "recaster", "lexium", "cursus"].includes(s.id)).map((target) => {
    const beam = lightCone(PALETTE.cold, 0, 0.5, 1.4, 34);
    beam.position.set(target.x, target.y + 34, target.z);
    const line = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(station.x, station.y + 6, station.z),
          new THREE.Vector3((station.x + target.x) / 2, 30, (station.z + target.z) / 2),
          new THREE.Vector3(target.x, target.y + 8.6, target.z),
        ), 60, 0.05, 5),
      glowMaterial(PALETTE.cold, 0),
    );
    world.add(beam, line);
    return { id: target.id as string, beam: beam.material as THREE.ShaderMaterial, line, power: 0, goal: 0 };
  });
  let chosen: string | null = null;
  const cold = new THREE.Color(PALETTE.cold);
  const names = [...plates.keys()];
  let warm: string | null = null;
  return {
    hot: names.map((name, id) => ({ object: plates.get(name)!.plate, id })),
    over(id) {
      warm = id === null ? null : names[id];
      context.tell({ type: "hover", name: warm });
    },
    down(id) {
      context.tell({ type: "skill", name: names[id] });
    },
    act(action) {
      if (action.type !== "skill") return;
      chosen = action.name;
      for (const beam of beams) beam.goal = action.projects.includes(beam.id) ? 1 : 0;
    },
    update(delta) {
      for (const [name, plate] of plates) {
        plate.power = damp(plate.power, warm === name || chosen === name ? 1 : chosen === null ? 0.7 : 0.16, 8, delta);
        // Comes off the wall toward whoever is choosing.
        plate.plate.position.z = damp(plate.plate.position.z, chosen === name ? 9.7 : warm === name ? 10.1 : 10.4, 10, delta);
        plate.plate.scale.setScalar(damp(plate.plate.scale.x, chosen === name ? 1.25 : 1, 10, delta));
        plate.material.color.setScalar(plate.power);
      }
      for (const beam of beams) {
        beam.power = damp(beam.power, beam.goal, 4, delta);
        beam.beam.uniforms.uStrength.value = beam.power * 0.9;
        (beam.line.material as THREE.MeshBasicMaterial).color.copy(cold).multiplyScalar(beam.power * 3);
        beam.line.visible = beam.power > 0.02;
      }
    },
  };
}

function ledge(context: Context): Exhibit {
  const { kit } = context;
  // Kept bare on purpose: a seat, a light, and the water.
  prop(context, "mid_century_lounge_chair", [1.4, 0, 9.6], 0.12, 1.15);
  prop(context, "wooden_lantern_01", [0.2, 0, 9.4], 0.5, 1.5);
  kit.box("warm", [0.06, 0.1, 0.06], [0.2, 0.3, 9.4]);
  for (let i = 0; i <= 12; i++) {
    const angle = (i / 12 - 0.5) * 1.7;
    kit.box("steel", [0.07, 1.15, 0.07], [Math.sin(angle) * 14.5, 0.57, Math.cos(angle) * 14.5]);
    if (i < 12) {
      const next = angle + 1.7 / 24;
      for (const y of [0.65, 1.13]) kit.box("steel", [2.08, 0.05, 0.05], [Math.sin(next) * 14.45, y, Math.cos(next) * 14.45], [0, next, 0]);
    }
  }
  const words = lettering([{ text: "What if?", size: 210, font: "display", color: "#dcebf7" }], 1024, 280, { align: "center", padding: 24 });
  words.color.multiplyScalar(1.7);
  kit.add(new THREE.PlaneGeometry(10, 2.73), words, place([0, 6.8, 18], TURNED), 3);
  return {};
}

function signal(context: Context): Exhibit {
  const { kit, live, world, props, station } = context;
  prop(context, "vintage_radio_transceiver", [6.6, 0.83, 9.4], 2.7, 1.4);
  prop(context, "metal_office_desk", [6.6, 0, 9.4], 2.7, 1.05);
  prop(context, "utility_box_01", [-6.6, 0, 9.6], -2.7, 1.5);
  prop(context, "utility_box_01", [-7.8, 0, 8.9], -2.5, 1.5);
  prop(context, "barrel_03", [-9.6, 0, 7.6], 0, 1.1);
  kit.cylinder("concrete", 2.7, 3.1, 0.9, [0, 0.45, 9.6], [0, 0, 0], 40);
  kit.cylinder("steel", 1.5, 1.8, 0.7, [0, 1.2, 9.6], [0, 0, 0], 32);
  kit.cylinder("red", 2.72, 2.72, 0.05, [0, 0.8, 9.6], [0, 0, 0], 40);
  const name = lettering([{ text: station.name, size: 190, font: "display", color: "#dbe6f2" }], 1024, 230, { align: "center", padding: 20 });
  name.color.multiplyScalar(1.5);
  for (const x of [4, 8.6]) kit.box("steel", [0.18, 5.4, 0.18], [x, 2.7, 10.8]);
  kit.box("steel", [5, 0.14, 0.3], [6.3, 4.3, 10.8]);
  kit.add(new THREE.PlaneGeometry(5.6, 1.26), name, place([6.3, 5.1, 10.6], TURNED), 2.4);

  // The lamp on its yoke. It turns on the spot and tips; the beam and the disc of light follow.
  const turret = new THREE.Group();
  turret.position.set(0, 1.5, 9.6);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.3, 0.5), context.materials.plain.steel);
    arm.position.set(side * 1.55, 1.1, 0);
    turret.add(arm);
  }
  const head = new THREE.Group();
  head.position.y = 2;
  const lamp = props.getObjectByName("portable_searchlight")?.clone(true);
  if (lamp) {
    lamp.position.set(0, -1.1, 0);
    lamp.scale.setScalar(13);
    lamp.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.material = inkFrom(node.material as THREE.Material, { map: null, lit: "#dfe4e9" });
    });
    head.add(lamp);
  }
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.86, 40), glowMaterial(PALETTE.bone, 5));
  lens.position.z = 1.72;
  head.add(lens);
  turret.add(head);
  live.add(turret);

  const beam = lightCone("#dcebff", 0.5, 0.85, 7.5, 60);
  world.add(beam);
  const spotMaterial = prepare(new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(7.4, 48), spotMaterial);
  world.add(disc);
  // Its own mark: a plain ring with initials. Nothing borrowed.
  const marks = [signalTexture(null), ...PROFILE_LINKS.map((link) => signalTexture(`/icons/social/${link.icon}.svg`)), signalTexture("@")];
  spotMaterial.map = marks[0];

  const from = new THREE.Vector3();
  const targets = [
    new THREE.Vector3(0, 46, 0),
    ...[12, 6, 0, -6, -12].map((side) => {
      // On the dark above the rocks, in front of whoever has parked.
      const [x, z] = toWorld(station, side, 21);
      return new THREE.Vector3(x, station.y + 15 - Math.abs(side) * 0.12, z);
    }),
  ];
  const words = [...PROFILE_LINKS.map((link) => link.label), "Email"];
  const signs = words.map((text, i) => {
    const material = lettering([{ text, size: 120, font: "display", color: "#e6edf5" }], 512, 150, { align: "center", padding: 14 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.05), material);
    sign.position.copy(targets[i + 1]).add(new THREE.Vector3(0, -3.6, 0));
    sign.rotation.y = station.angle + Math.PI;
    world.add(sign);
    const box = catcher(world, [targets[i + 1].x, targets[i + 1].y - 1, targets[i + 1].z], [5.6, 9, 0.4], station.angle);
    return { material, box };
  });
  const aim = targets[0].clone();
  let target = 0;
  let spread = 1;
  const reach = new THREE.Vector3();
  const flat = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);
  const local = new THREE.Vector3();
  return {
    hot: signs.map(({ box }, id) => ({ object: box, id })),
    over(id) {
      if (id !== null) context.tell({ type: "aim", link: id });
    },
    up(_, moved) {
      if (!moved && target) context.tell({ type: "open", link: target - 1 });
    },
    act(action) {
      if (action.type !== "aim") return;
      const next = action.link === null ? 0 : action.link + 1;
      if (next === target) return;
      target = next;
      spotMaterial.map = marks[next];
    },
    update(delta, time) {
      signs.forEach(({ material }, i) => (material.opacity = damp(material.opacity, live.scale.x < 0.99 ? 0 : target === i + 1 ? 1 : 0.62, 7, delta)));
      const drift = target ? 0 : 1;
      reach.copy(targets[target]).add(flat.set(Math.sin(time * 0.3) * 5 * drift, 0, Math.cos(time * 0.23) * 5 * drift));
      aim.lerp(reach, 1 - Math.exp(-3.2 * delta));
      head.getWorldPosition(from);
      local.copy(aim);
      live.worldToLocal(local).sub(turret.position);
      turret.rotation.y = Math.atan2(local.x, local.z);
      head.rotation.x = -Math.atan2(local.y - 2, Math.hypot(local.x, local.z));
      const length = from.distanceTo(aim);
      beam.position.copy(from);
      beam.quaternion.setFromUnitVectors(down, reach.copy(aim).sub(from).normalize());
      // Close by the disc is small and sharp; thrown at the roof it spreads.
      spread += ((target ? 0.5 : 1) - spread) * (1 - Math.exp(-3.2 * delta));
      beam.scale.set(spread, length / 60, spread);
      disc.scale.setScalar(spread);
      disc.position.copy(aim);
      disc.lookAt(from);
      (beam.material as THREE.ShaderMaterial).uniforms.uStrength.value = live.scale.x > 0.99 ? 0.5 : 0;
      spotMaterial.opacity = live.scale.x > 0.99 ? 0.95 : 0;
    },
  };
}

/** The glow behind the name on the hub: the letters stand in front of it as dark steel. */
function redHaze() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext("2d")!;
  c.scale(4, 4);
  // A flat red sun, breaking into dots at its edge.
  c.fillStyle = "#c30d17";
  c.beginPath();
  c.arc(128, 70, 46, 0, Math.PI * 2);
  c.fill();
  for (let ring = 0; ring < 6; ring++) {
    for (let i = 0; i < 64; i++) {
      const angle = ((i + (ring % 2) / 2) / 64) * Math.PI * 2;
      c.beginPath();
      c.arc(128 + Math.cos(angle) * (48.6 + ring * 4.2), 70 + Math.sin(angle) * (48.6 + ring * 4.2), 2 - ring * 0.3, 0, Math.PI * 2);
      c.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A disc of light with a mark in it, as thrown by the lamp. */
function signalTexture(mark: string | null) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const base = () => {
    const g = c.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size / 2);
    g.addColorStop(0, "#c6d9ee");
    g.addColorStop(0.82, "#7f9dbd");
    g.addColorStop(1, "#000");
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
    c.strokeStyle = "#05070a";
    c.lineWidth = 14;
    c.beginPath();
    c.arc(size / 2, size / 2, size * 0.36, 0, Math.PI * 2);
    c.stroke();
  };
  const write = (text: string, height: number) => {
    c.font = `400 ${height}px ${getComputedStyle(document.documentElement).getPropertyValue("--font-bebas-neue") || "sans-serif"}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#05070a";
    c.fillText(text, size / 2, size / 2 + height * 0.06);
  };
  base();
  if (!mark) write("AS", 240);
  else if (mark === "@") write("@", 230);
  else {
    const image = new Image();
    image.onload = () => {
      c.drawImage(image, size * 0.31, size * 0.31, size * 0.38, size * 0.38);
      texture.needsUpdate = true;
    };
    image.src = mark;
  }
  return texture;
}

/** A one-colour logo as light on black, or the name when there is no logo. */
function iconTexture(icon: string | undefined, name: string) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#000";
  c.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (!icon) {
    c.fillStyle = "#fff";
    c.font = "500 20px sans-serif";
    c.textAlign = "center";
    c.fillText(name, size / 2, size / 2, size - 12);
    return texture;
  }
  const image = new Image();
  image.onload = () => {
    // The files are dark on nothing: use them as a mask, then fill with white.
    const mask = document.createElement("canvas");
    mask.width = mask.height = size;
    const m = mask.getContext("2d")!;
    m.drawImage(image, 24, 24, 80, 80);
    m.globalCompositeOperation = "source-in";
    m.fillStyle = "#fff";
    m.fillRect(0, 0, size, size);
    c.drawImage(mask, 0, 0);
    texture.needsUpdate = true;
  };
  image.src = `/icons/tech/${icon}.svg`;
  return texture;
}

const BUILD: Record<StationId, (context: Context) => Exhibit> = { arrival, solace, recaster, lexium, cursus, records, tools, ledge, signal };

/** The coloured lamp each station gives the cave (see `uniforms.uGlowAt`). */
export const LAMP: Record<StationId, { color: string; power: number; at: Vec }> = {
  arrival: { color: PALETTE.bone, power: 1, at: [0, 11, 2] },
  solace: { color: PALETTE.warm, power: 1.13, at: [0, 5.4, 6.6] },
  recaster: { color: "#a9ecd3", power: 1.05, at: [0, 6.6, 5.6] },
  lexium: { color: "#ffe2a8", power: 1.13, at: [0, 6.6, 5.4] },
  cursus: { color: "#ffc37a", power: 1.05, at: [0, 6.6, 5.2] },
  records: { color: "#eef1f4", power: 1.13, at: [0, 6.4, 5.8] },
  tools: { color: "#f1f3f5", power: 1.29, at: [0, 6.8, 5.4] },
  ledge: { color: "#8dbbe0", power: 1.29, at: [0, 9, 16] },
  signal: { color: "#e6edf5", power: 1.13, at: [0, 7.5, 5.6] },
};

export function createStations(materials: Materials, props: THREE.Object3D, picture: Context["picture"], glows: { at: THREE.Vector4[]; color: THREE.Color[] }, tell: Context["tell"] = () => {}) {
  const group = new THREE.Group();
  const exhibits = new Map<StationId, Exhibit>();
  const lives: { live: THREE.Group; from: number }[] = [];
  const bases = new Map<StationId, THREE.Matrix4>();
  STATIONS.forEach((station, i) => {
    const base = new THREE.Matrix4().makeRotationY(station.angle).setPosition(station.x, station.y, station.z);
    const start = i ? 1.1 + i * 0.16 : 0.9;
    const kit = new Kit(materials, base, start, 1.7);
    const live = new THREE.Group();
    live.applyMatrix4(base);
    bases.set(station.id, base);
    exhibits.set(station.id, BUILD[station.id]({ station, kit, live, world: group, props, picture, materials, tell }));
    lives.push({ live, from: station.id === "arrival" ? 0.4 : start + 2.6 });
    group.add(kit.build(), live);
    const lamp = LAMP[station.id];
    const at = new THREE.Vector3(...lamp.at).applyMatrix4(base);
    glows.at[i].set(at.x, at.y, at.z, station.id === "arrival" ? 28 : 24);
    glows.color[i].set(lamp.color).multiplyScalar(lamp.power);
  });
  return {
    group,
    exhibits,
    /** Each station's own axes, in the world. */
    bases,
    /** Moving parts cannot fly in with the kit, so they grow into place once it has landed. */
    settle(seconds: number) {
      for (const { live, from } of lives) {
        const t = THREE.MathUtils.clamp((seconds - from) / 0.6, 0, 1);
        live.scale.setScalar(Math.max(0.0001, 1 - (1 - t) ** 3));
      }
    },
  };
}

