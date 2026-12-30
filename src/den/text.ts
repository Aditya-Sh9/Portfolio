import * as THREE from "three";
import { ShapePath } from "three";
import { LETTERS } from "./letters";

/** Text drawn to a texture in the site's own fonts (already loaded by the page). */
export type TextLine = { text: string; size: number; font?: "display" | "body"; color?: string; gap?: number };

const family = (font: "display" | "body") => {
  const name = font === "display" ? "--font-bebas-neue" : "--font-space-grotesk";
  return getComputedStyle(document.documentElement).getPropertyValue(name) || "sans-serif";
};

export function textTexture(lines: readonly TextLine[], width: number, height: number, options: { align?: CanvasTextAlign; background?: string; padding?: number } = {}) {
  const { align = "left", background, padding = 24 } = options;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d")!;
  if (background) {
    c.fillStyle = background;
    c.fillRect(0, 0, width, height);
  }
  c.textAlign = align;
  c.textBaseline = "top";
  const x = align === "center" ? width / 2 : padding;
  let y = padding;
  for (const { text, size, font = "body", color = "#f4f4f1", gap = 1.15 } of lines) {
    c.font = `${font === "body" ? 500 : 400} ${size}px ${family(font)}`;
    c.fillStyle = color;
    let line = "";
    for (const word of text.split(" ")) {
      if (line && c.measureText(`${line} ${word}`).width > width - padding * 2) {
        c.fillText(line, x, y);
        y += size * gap;
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    c.fillText(line, x, y);
    y += size * gap;
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** One letter of the name sign as solid steel, one unit tall per em. */
export function letterGeometry(letter: string, depth: number) {
  const path = new ShapePath();
  for (const [, command, rest] of LETTERS[letter].path.matchAll(/([MLCQ])([^MLCQ]*)/g)) {
    const n = rest.trim().split(" ").map(Number);
    if (command === "M") path.moveTo(n[0], n[1]);
    else if (command === "L") path.lineTo(n[0], n[1]);
    else if (command === "Q") path.quadraticCurveTo(n[0], n[1], n[2], n[3]);
    else path.bezierCurveTo(n[0], n[1], n[2], n[3], n[4], n[5]);
  }
  return new THREE.ExtrudeGeometry(path.toShapes(), { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 6 });
}

export const letterWidth = (letter: string) => LETTERS[letter].width;
