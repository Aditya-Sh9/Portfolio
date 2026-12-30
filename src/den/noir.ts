import * as THREE from "three";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";
import { InkMaterial, uniforms } from "./materials";

/**
 * Turns the drawn scene into a page: contour lines, and speed lines, in one pass, then
 * a second small one that smooths the edges. That is all the screen-sized work there is.
 *
 * Lines are found where depth breaks, where the surface turns sharply, and between pieces. On lit
 * paper they are black. Between two dark shapes there is only a faint one: the air behind separates them.
 */
export function createNoir(renderer: THREE.WebGLRenderer) {
  const target = new THREE.WebGLRenderTarget(16, 16, { count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  target.textures[0].colorSpace = THREE.SRGBColorSpace;
  target.depthTexture = new THREE.DepthTexture(16, 16, THREE.UnsignedIntType);
  const page = new THREE.WebGLRenderTarget(16, 16, { depthBuffer: false });

  const ink = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uColor: { value: target.textures[0] },
      uAux: { value: target.textures[1] },
      uDepth: { value: target.depthTexture },
      uLine: { value: 1 },
      uNear: { value: 0.3 },
      uRush: { value: 0 },
      uTime: uniforms.uTime,
    },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uColor, uAux, uDepth;
      uniform float uLine, uNear, uRush, uTime;
      varying vec2 vUv;
      float bright(vec3 c) { return dot(c, vec3(0.3, 0.55, 0.15)); }
      float hash(float n) { return fract(sin(n * 91.7) * 43758.5453); }
      void main() {
        vec2 size = vec2(textureSize(uColor, 0));
        vec2 dx = vec2(uLine / size.x, 0.0), dy = vec2(0.0, uLine / size.y);
        vec3 c = texture2D(uColor, vUv).rgb;
        // Depth as stored is straight along any flat surface, so a bend in it is an edge.
        float d = 1.0 - texture2D(uDepth, vUv).r;
        float dl = 1.0 - texture2D(uDepth, vUv - dx).r, dr = 1.0 - texture2D(uDepth, vUv + dx).r;
        float du = 1.0 - texture2D(uDepth, vUv + dy).r, dd = 1.0 - texture2D(uDepth, vUv - dy).r;
        float near = max(d, 1e-5);
        float bend = max(abs(dl + dr - 2.0 * d), abs(du + dd - 2.0 * d)) / near;
        float far = uNear / near;
        float line = smoothstep(0.05, 0.11, bend);

        vec4 l = texture2D(uAux, vUv - dx), r = texture2D(uAux, vUv + dx), u = texture2D(uAux, vUv + dy), b = texture2D(uAux, vUv - dy);
        float turn = max(length(l.xyz - r.xyz), length(u.xyz - b.xyz));
        float rock = step(l.a, 0.07) * step(r.a, 0.07);
        line = max(line, smoothstep(0.3, 0.5, turn) * (1.0 - rock) * (1.0 - smoothstep(20.0, 45.0, far)));
        float piece = max(abs(l.a - r.a), abs(u.a - b.a));
        line = max(line, smoothstep(0.004, 0.012, piece) * 0.5 * (1.0 - smoothstep(10.0, 26.0, far)));

        // Light is never drawn over: a thin strip would be all outline.
        line *= step(texture2D(uAux, vUv).a, 0.99);

        float around = max(bright(c), max(max(bright(texture2D(uColor, vUv - dx).rgb), bright(texture2D(uColor, vUv + dx).rgb)), max(bright(texture2D(uColor, vUv + dy).rgb), bright(texture2D(uColor, vUv - dy).rgb))));
        vec3 pen = mix(vec3(0.03, 0.036, 0.045), vec3(0.002), smoothstep(0.02, 0.07, around));
        // On the car only its outline is drawn pale; panel gaps stay black on black.
        float inside = step(0.95, min(min(l.a, r.a), min(u.a, b.a)));
        pen = mix(pen, vec3(0.002), inside);
        c = mix(c, pen, line * (1.0 - smoothstep(30.0, 110.0, far) * 0.85));

        // Speed lines: wedges from the edge of the page toward the middle, redrawn eight times a second.
        vec2 p = (vUv - vec2(0.5, 0.52)) * vec2(size.x / size.y, 1.0);
        float angle = atan(p.y, p.x) * 34.0, wedge = floor(angle), beat = floor(uTime * 8.0);
        float seed = hash(wedge + beat * 17.0);
        float start = 1.25 - uRush * (0.5 + 0.3 * hash(seed + 3.0));
        float across = abs(fract(angle) - 0.5) * 2.0;
        float reach = length(p) - start;
        c = mix(c, vec3(0.9), step(0.62, seed) * step(across, reach * 1.9) * step(0.0, reach) * step(0.01, uRush));

        // The corners fall away to black.
        c *= 1.0 - smoothstep(0.62, 1.15, length(p)) * 0.5;
        c = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const smooth = new THREE.ShaderMaterial({ ...FXAAShader, uniforms: THREE.UniformsUtils.clone(FXAAShader.uniforms), depthTest: false, depthWrite: false });
  smooth.uniforms.tDiffuse.value = page.texture;

  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ink);
  sheet.frustumCulled = false;
  const flat = new THREE.Scene();
  flat.add(sheet);
  const still = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return {
    target,
    resize(width: number, height: number, ratio: number) {
      const w = Math.max(16, Math.round(width));
      const h = Math.max(16, Math.round(height));
      target.setSize(w, h);
      page.setSize(w, h);
      smooth.uniforms.resolution.value.set(1 / w, 1 / h);
      ink.uniforms.uLine.value = Math.max(1, ratio * 1.05);
    },
    render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, rush: number) {
      ink.uniforms.uNear.value = camera.near;
      ink.uniforms.uRush.value = rush;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      sheet.material = ink;
      renderer.setRenderTarget(page);
      renderer.render(flat, still);
      sheet.material = smooth;
      renderer.setRenderTarget(null);
      renderer.render(flat, still);
    },
    dispose() {
      target.depthTexture?.dispose();
      target.dispose();
      page.dispose();
      ink.dispose();
      smooth.dispose();
      sheet.geometry.dispose();
    },
  };
}

/** Draws, once, what the moon can see. Nothing that casts this shadow ever moves. */
export function castMoon(renderer: THREE.WebGLRenderer, scene: THREE.Scene, size: number) {
  const shade = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  shade.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  const moon = new THREE.PerspectiveCamera(104, 1, 12, 190);
  moon.position.copy(uniforms.uMoonAt.value);
  moon.up.set(0, 0, 1);
  moon.lookAt(0, 0, 0);
  moon.updateMatrixWorld();
  const hidden: THREE.Object3D[] = [];
  scene.traverse((node) => {
    if ((node instanceof THREE.Mesh || node instanceof THREE.Points) && !(node.material instanceof InkMaterial && node.userData.shades) && node.visible) hidden.push(node);
  });
  for (const node of hidden) node.visible = false;
  const plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  scene.overrideMaterial = plain;
  renderer.setRenderTarget(shade);
  renderer.clear();
  renderer.render(scene, moon);
  renderer.setRenderTarget(null);
  scene.overrideMaterial = null;
  for (const node of hidden) node.visible = true;
  plain.dispose();
  uniforms.uMoonShade.value = shade.depthTexture;
  uniforms.uMoonMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(moon.projectionMatrix).multiply(moon.matrixWorldInverse);
  return () => {
    shade.depthTexture?.dispose();
    shade.dispose();
    uniforms.uMoonShade.value = null;
  };
}
