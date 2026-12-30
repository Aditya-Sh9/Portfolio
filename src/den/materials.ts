import * as THREE from "three";

/**
 * Everything in the Den is drawn like a comic: a few flat tones with clean edges, and air that gets
 * lighter with distance. Stone is blue and quiet, made things are neutral and bright. Contour lines are added afterwards from the second picture every material writes (which way
 * the surface faces, and which piece it is; see `noir.ts`).
 *
 * Still things are merged by a `Kit`: each piece carries its own pivot and delay and flies to its
 * place in the vertex shader, so thousands of parts can move and nothing is computed in JavaScript.
 */

export const MAX_GLOWS = 11;
/** The first nine belong to the stations; the rest to the car. */
const STILL_GLOWS = 9;

export const uniforms = {
  uTime: { value: 0 },
  /** Seconds since the assembly began. Far past the end by default: everything in place. */
  uAssemble: { value: 1000 },
  /** Lamps: place and reach, then colour (its brightness is the lamp's power). */
  uGlowAt: { value: Array.from({ length: MAX_GLOWS }, () => new THREE.Vector4(0, -500, 0, 1)) },
  uGlowColor: { value: Array.from({ length: MAX_GLOWS }, () => new THREE.Color(0, 0, 0)) },
  /** The moon: where it hangs, and the one shadow picture taken from there. */
  uMoonAt: { value: new THREE.Vector3(0, 80, 0) },
  uMoonMatrix: { value: new THREE.Matrix4() },
  uMoonShade: { value: null as THREE.Texture | null },
  /** The headlights: place and strength, then direction. */
  uHeadAt: { value: new THREE.Vector4(0, -500, 0, 0) },
  uHeadTo: { value: new THREE.Vector3(0, 0, 1) },
  /** The car's shadow: x, z, heading, strength. */
  uCarShade: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** The air: what everything fades into with distance. Lighter than the shadows, so near stands out from far. */
  uHaze: { value: new THREE.Color("#1a2636") },
};

/** How long one piece takes to land. */
export const PIECE_SECONDS = 1.5;

const VERTEX_HEAD = /* glsl */ `
uniform float uAssemble;
varying vec3 vDenWorld;
varying vec3 vDenNormal;
varying float vDenId;
float denHash(float n) { return fract(sin(n) * 43758.5453); }
#ifdef DEN_PIECES
attribute vec4 aPiece;
mat3 denTurn(vec3 axis, float a) {
  float s = sin(a), c = cos(a), o = 1.0 - c;
  return mat3(
    o*axis.x*axis.x + c, o*axis.x*axis.y + axis.z*s, o*axis.z*axis.x - axis.y*s,
    o*axis.x*axis.y - axis.z*s, o*axis.y*axis.y + c, o*axis.y*axis.z + axis.x*s,
    o*axis.z*axis.x + axis.y*s, o*axis.y*axis.z - axis.x*s, o*axis.z*axis.z + c);
}
#endif
`;

/** Needs `transformed` and `denN`, both in the object's own axes. */
const VERTEX_MOVE = /* glsl */ `
vDenId = 0.5;
#ifdef DEN_PIECES
  float denSeed = denHash(dot(aPiece.xyz, vec3(12.9898, 78.233, 37.719)));
  float denT = clamp((uAssemble - aPiece.w) / ${PIECE_SECONDS.toFixed(1)}, 0.0, 1.0);
  float denLeft = pow(1.0 - denT, 3.0);
  mat3 denSpin = denTurn(normalize(vec3(denHash(denSeed + 1.0) - 0.5, denHash(denSeed + 2.0) - 0.5, denHash(denSeed + 3.0) - 0.5) + 0.001), denLeft * (5.0 + denSeed * 9.0));
  denN = denSpin * denN;
  // In from a wide spiral overhead, turning as it comes, small until it is on its way.
  float denAngle = denSeed * 6.2832 + denLeft * 3.4;
  vec3 denFrom = vec3(cos(denAngle), 0.0, sin(denAngle)) * denLeft * (18.0 + 26.0 * denHash(denSeed + 4.0));
  denFrom.y = denLeft * (14.0 + 30.0 * denHash(denSeed + 5.0)) - sin(denT * 3.1416) * 1.5 * denSeed;
  transformed = aPiece.xyz + denSpin * (transformed - aPiece.xyz) * smoothstep(0.0, 0.12, denT) + denFrom;
  vDenId = 0.1 + 0.8 * denSeed;
#endif
vDenWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
vDenNormal = mat3(modelMatrix) * denN;
`;

/** The second picture. Anything see-through writes nothing to it, so it gets no contour of its own. */
const AUX = "layout(location = 1) out highp vec4 pcAux;\n";

const INK_VERTEX = /* glsl */ `
${VERTEX_HEAD}
varying vec2 vUv;
void main() {
  vec3 transformed = position;
  vec3 denN = normal;
  vUv = uv;
  ${VERTEX_MOVE}
  gl_Position = projectionMatrix * viewMatrix * vec4(vDenWorld, 1.0);
}
`;

/** Rock never moves, so its light is worked out once (`lightRock` in `cave.ts`) and only cut into tones here. */
const ROCK_VERTEX = /* glsl */ `
attribute vec4 aRock;
attribute float aInk;
varying vec4 vRock;
varying float vInk;
varying vec3 vDenWorld;
varying vec3 vDenNormal;
void main() {
  vRock = aRock;
  vInk = aInk;
  vDenWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vDenNormal = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(vDenWorld, 1.0);
}
`;

const EDGE = /* glsl */ `
/** A clean step between two flat tones, one pixel soft. */
float edge(float at, float v) {
  float w = clamp(fwidth(v), 0.002, 0.08);
  return smoothstep(at - w, at + w, v);
}
`;

const ROCK_FRAGMENT = /* glsl */ `
${AUX}
uniform vec3 uHaze, uLit, uShade;
varying vec4 vRock;
varying float vInk;
varying vec3 vDenWorld;
varying vec3 vDenNormal;
${EDGE}
void main() {
  float tone = vRock.a;
  vec3 color = mix(uShade, uLit * 0.3, edge(0.2, tone));
  color = mix(color, uLit * 0.62, edge(0.42, tone));
  color = mix(color, uLit, edge(0.66, tone));
  // Lamps nearby wash the stone in their colour, in two flat steps.
  float wash = max(vRock.r, max(vRock.g, vRock.b));
  vec3 tint = vRock.rgb / max(wash, 0.001);
  color = mix(color, (color + uLit * 0.12) * mix(vec3(1.0), tint, 0.8), edge(0.16, wash));
  color = mix(color, (color * 1.5 + uLit * 0.16) * mix(vec3(1.0), tint, 0.8), edge(0.4, wash));
  // Crevices are filled in with ink, thick where they are deep.
  color = mix(color, uShade * 0.3, edge(0.5, vInk));
  float far = length(cameraPosition - vDenWorld);
  float air = 1.0 - exp(-max(0.0, far - 24.0) * 0.0085);
  color = mix(color, uHaze * mix(1.0, 0.35, smoothstep(4.0, 34.0, vDenWorld.y)), air * (0.75 + 0.35 * smoothstep(6.0, -10.0, vDenWorld.y)));
  gl_FragColor = vec4(color, 1.0);
  pcAux = vec4(normalize(vDenNormal) * 0.5 + 0.5, 0.05);
}
`;

const INK_FRAGMENT = /* glsl */ `
${AUX}
uniform vec4 uGlowAt[${MAX_GLOWS}];
uniform vec3 uGlowColor[${MAX_GLOWS}];
uniform vec3 uMoonAt, uHeadTo, uHaze, uLit, uShade;
uniform mat4 uMoonMatrix;
uniform sampler2D uMoonShade;
uniform vec4 uHeadAt, uCarShade;
uniform float uMoonShare;
#ifdef INK_MAP
uniform sampler2D uMap;
#endif
varying vec3 vDenWorld;
varying vec3 vDenNormal;
varying float vDenId;
varying vec2 vUv;

float moonlight(vec3 p, vec3 n, float far) {
  vec4 at = uMoonMatrix * vec4(p + n * 0.12, 1.0);
  vec3 q = at.xyz / at.w;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 1.0;
  if (far > 45.0) return step(q.z, texture(uMoonShade, q.xy).r);
  // Nine neighbours weighed by hand, then cut hard: a clean curved edge without stair steps.
  vec2 size = vec2(textureSize(uMoonShade, 0));
  vec2 f = q.xy * size, i = floor(f), t = f - i;
  vec3 wx = vec3(1.0 - t.x, 1.0, t.x), wy = vec3(1.0 - t.y, 1.0, t.y);
  float lit = 0.0;
  for (int y = 0; y < 3; y++)
    for (int x = 0; x < 3; x++)
      lit += wx[x] * wy[y] * step(q.z, texture(uMoonShade, (i + vec2(x, y) - 0.5) / size).r);
  lit *= 0.25;
  return smoothstep(0.35, 0.65, lit);
}

${EDGE}
void main() {
  vec3 smoothN = normalize(vDenNormal);
  #ifdef INK_FLAT
    vec3 n = normalize(cross(dFdx(vDenWorld), dFdy(vDenWorld)));
  #else
    vec3 n = gl_FrontFacing ? smoothN : -smoothN;
  #endif
  vec3 view = cameraPosition - vDenWorld;
  float far = length(view);
  view /= far;

  float tone = 0.0;
  vec3 tint = vec3(0.0);
  float carShade = 1.0;
  if (n.y > 0.8) {
    vec2 q = vDenWorld.xz - uCarShade.xy;
    float s = sin(uCarShade.z), c = cos(uCarShade.z);
    q = abs(vec2(q.x * c - q.y * s, q.x * s + q.y * c)) - vec2(0.86, 2.1);
    carShade = 1.0 - uCarShade.w * step(length(max(q, 0.0)) - 0.25, 0.0) * step(abs(vDenWorld.y - uHeadAt.y), 1.6);
  }
  // The last few lamps travel with the car and light only the car: a pool of light sliding over the
  // floor with a hard edge is all one would look at.
  #ifdef INK_BODY
    const int lamps = ${MAX_GLOWS};
  #else
    const int lamps = ${STILL_GLOWS};
  #endif
  for (int i = 0; i < lamps; i++) {
    vec3 l = uGlowAt[i].xyz - vDenWorld;
    float d = dot(l, l);
    if (d > uGlowAt[i].w * uGlowAt[i].w) continue;
    d = sqrt(d);
    float near = 1.0 - d / uGlowAt[i].w;
    float f = max(0.0, dot(n, l / d) * 0.8 + 0.2) * near;
    vec3 c = uGlowColor[i] * f;
    tone += max(c.r, max(c.g, c.b));
    tint += c;
  }
  vec3 toMoon = normalize(uMoonAt - vDenWorld);
  float moon = max(0.0, dot(n, toMoon)) * uMoonShare;
  if (moon > 0.0) moon *= moonlight(vDenWorld, smoothN, far);
  tone += moon;
  tint += vec3(0.95, 0.98, 1.0) * moon;
  vec3 toHead = vDenWorld - uHeadAt.xyz;
  float headFar = length(toHead);
  float head = smoothstep(0.86, 0.875, dot(toHead / headFar, uHeadTo)) * max(0.0, 1.0 - headFar / 46.0) * uHeadAt.w;
  head *= n.y > 0.8 ? 0.9 : max(0.15, -dot(n, toHead / headFar));
  tone += head;
  tint += vec3(1.0, 0.97, 0.9) * head;
  tone *= carShade;
  tint = tone > 0.001 ? tint / max(tint.r, max(tint.g, max(tint.b, 0.001))) : vec3(1.0);

  vec3 lit = uLit;
  #ifdef INK_MAP
    // Found models come with photographs on them. Three greys and a hint of the colour are enough.
    vec3 photo = texture2D(uMap, vUv).rgb;
    float grey = dot(photo, vec3(0.3, 0.55, 0.15));
    lit *= mix(vec3(1.0), photo / max(0.02, max(photo.r, max(photo.g, photo.b))), 0.4) * (grey > 0.2 ? 1.0 : grey > 0.06 ? 0.55 : 0.22);
  #endif
  #ifdef INK_CAR
    // Black, with the reflections drawn as shapes: a long lamp overhead and a bright horizon line.
    vec3 r = reflect(-view, n);
    float shine = step(0.86, r.y) * step(abs(fract(r.x * 1.3 + 0.5) - 0.5), 0.17) + step(abs(r.y - 0.16), 0.045) * step(0.2, 1.0 - abs(dot(view, n)));
    float rim = step(0.8, 1.0 - max(0.0, dot(view, n)));
    vec3 color = mix(uShade, uLit * 0.07 * tint, edge(0.5, tone));
    color = mix(color, uLit * mix(vec3(1.0), tint, 0.5), clamp(shine + rim * 0.55, 0.0, 1.0));
  #else
    vec3 color = mix(uShade, lit * tint * 0.2, edge(0.16, tone));
    color = mix(color, lit * tint * 0.52, edge(0.36, tone));
    color = mix(color, lit * tint, edge(0.62, tone));
  #endif
  // A little air between near and far. Made things keep nearly all of their contrast.
  color = mix(color, uHaze, 0.38 * (1.0 - exp(-max(0.0, far - 24.0) * 0.0085)));
  gl_FragColor = vec4(color, 1.0);
  #ifdef INK_BODY
    pcAux = vec4(smoothN * 0.5 + 0.5, 0.98);
  #else
    pcAux = vec4(n * 0.5 + 0.5, vDenId);
  #endif
}
`;

type InkLook = { lit: THREE.ColorRepresentation; shade?: THREE.ColorRepresentation; map?: THREE.Texture | null; kind?: "rock" | "car"; /** Part of the car: its inner edges are not outlined. */ body?: boolean; flat?: boolean; /** How much the moon counts, 0 to 1. */ moon?: number; pieces?: boolean };

/** A flat, inked surface. */
export class InkMaterial extends THREE.ShaderMaterial {
  readonly look: InkLook;
  constructor(look: InkLook) {
    super({
      defines: {
        ...(look.pieces && { DEN_PIECES: "" }),
        ...(look.map && { INK_MAP: "" }),
        ...(look.kind === "car" && { INK_CAR: "" }),
        ...((look.body || look.kind === "car") && { INK_BODY: "" }),
        ...(look.flat && { INK_FLAT: "" }),
      },
      uniforms: {
        ...uniforms,
        uLit: { value: new THREE.Color(look.lit) },
        uShade: { value: new THREE.Color(look.shade ?? "#050608") },
        uMoonShare: { value: look.moon ?? 0.5 },
        ...(look.map && { uMap: { value: look.map } }),
      },
      vertexShader: look.kind === "rock" ? ROCK_VERTEX : INK_VERTEX,
      fragmentShader: look.kind === "rock" ? ROCK_FRAGMENT : INK_FRAGMENT,
    });
    this.look = look;
  }
}

/** Turns a material that came with a found model into ink. */
export function inkFrom(source: THREE.Material, look: Partial<InkLook> = {}) {
  const map = source instanceof THREE.MeshStandardMaterial ? source.map : null;
  const material = new InkMaterial({ lit: "#aab2bd", map, ...look });
  material.side = source.side;
  return material;
}

/** Lets a plain, unlit material (signs, lamps, screens) fly in and take part in the contours. */
export function prepare<T extends THREE.MeshBasicMaterial>(material: T, options: { pieces?: boolean } = {}): T {
  const { pieces = false } = options;
  // Cut-out letters are see-through round their edges but count as solid, so no outline runs through them.
  const clear = material.transparent && !material.alphaTest;
  material.defines = { ...material.defines, ...(pieces && { DEN_PIECES: "" }) };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uAssemble: uniforms.uAssemble });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTEX_HEAD}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvec3 denN = normal;\n${VERTEX_MOVE}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${AUX}varying vec3 vDenNormal;\nvarying float vDenId;`)
      .replace("#include <dithering_fragment>", clear ? "pcAux = vec4(0.0);" : "pcAux = vec4(normalize(vDenNormal) * 0.5 + 0.5, 1.0);");
  };
  material.customProgramCacheKey = () => `den-${pieces}-${clear}`;
  return material;
}

/** Marks a hand-written effect (mist, beams, water) as taking no part in the contours. */
export function effect(material: THREE.ShaderMaterial, aux = "vec4(0.0)") {
  material.fragmentShader = AUX + material.fragmentShader.replace(/void main\(\) \{/, `void main() { pcAux = ${aux};`);
  return material;
}

/** Colours, darkest first. Red is the only accent; warm light marks SOLACE's corner. */
export const PALETTE = {
  steel: "#15171a",
  black: "#070809",
  cold: "#a9c4dd",
  moon: "#a3bcd6",
  red: "#ff1420",
  warm: "#ffb066",
  green: "#4fc29b",
  gold: "#e0b13a",
  amber: "#e8a23a",
  bone: "#f4f4f1",
} as const;

export type SurfaceName = "rock" | "concrete" | "floor" | "asphalt" | "plate" | "steel" | "black";
export type GlowName = "cold" | "red" | "warm" | "green" | "gold" | "amber" | "dim";
export type MaterialName = SurfaceName | GlowName;

/** A flat, unlit colour: strips, lamps, lines. */
export function glowMaterial(color: string, strength: number, pieces = false) {
  return prepare(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength) }), { pieces });
}

/** The shared materials. `pieces` ones expect geometry made by a `Kit`. */
export function createMaterials() {
  const make = (pieces: boolean): Record<MaterialName, THREE.Material> => ({
    rock: new InkMaterial({ lit: "#6b7a90", shade: "#06080c", kind: "rock", moon: 0.3, pieces }),
    concrete: new InkMaterial({ lit: "#a7afba", pieces }),
    floor: new InkMaterial({ lit: "#5c5e62", shade: "#0b0c0e", moon: 0.36, pieces }),
    asphalt: new InkMaterial({ lit: "#434549", shade: "#08090a", moon: 0.36, pieces }),
    plate: new InkMaterial({ lit: "#c3cad3", pieces }),
    steel: new InkMaterial({ lit: "#dfe4e9", shade: "#08090c", pieces }),
    black: new InkMaterial({ lit: "#4a515c", shade: "#030304", pieces }),
    cold: glowMaterial(PALETTE.bone, 1, pieces),
    red: glowMaterial(PALETTE.red, 1, pieces),
    warm: glowMaterial(PALETTE.warm, 1, pieces),
    green: glowMaterial(PALETTE.green, 1, pieces),
    gold: glowMaterial(PALETTE.gold, 1, pieces),
    amber: glowMaterial(PALETTE.amber, 1, pieces),
    dim: glowMaterial(PALETTE.cold, 0.3, pieces),
  });
  return { pieces: make(true), plain: make(false) };
}

export type Materials = ReturnType<typeof createMaterials>;
