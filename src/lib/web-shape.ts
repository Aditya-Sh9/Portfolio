/**
 * The corner web's shape, shared by the flat SVG and the 3D scene so the two line up:
 * a quarter web spun from the top-right corner of a square box, spokes plus sagging rings.
 */
export const WEB_SIZE = 400;
export const WEB_SPOKES = [90, 106, 123, 141, 158, 180] as const;
export const WEB_RINGS = [62, 118, 182, 254, 332] as const;
/** How far in a ring's thread sags between two spokes, as a share of its radius. */
export const WEB_SAG = 0.86;

/** A point of the web in box coordinates (origin top-left, y down). */
export function webPoint(radius: number, deg: number): [x: number, y: number] {
  const a = (deg * Math.PI) / 180;
  return [WEB_SIZE + radius * Math.cos(a), radius * Math.sin(a)];
}
