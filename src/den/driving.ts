import { edgeDistance, groundHeight } from "./layout";

/** What the driver is asking for, from keys, buttons or the autopilot. */
export type DriveInput = { throttle: number; steer: number; handbrake: boolean; boost: boolean };

export type CarState = {
  x: number;
  y: number;
  z: number;
  heading: number;
  /** World velocity, so the car can slide. */
  vx: number;
  vz: number;
  /** Along the nose; negative in reverse. */
  speed: number;
  /** Sideways speed, for skids. */
  slip: number;
  steer: number;
  pitch: number;
};

export const createCarState = (x: number, z: number, heading: number): CarState => ({
  x, y: groundHeight(x, z), z, heading, vx: 0, vz: 0, speed: 0, slip: 0, steer: 0, pitch: 0,
});

export const TOP_SPEED = 27;
const BOOST_SPEED = 38;
const REVERSE_SPEED = 9;
const WHEELBASE = 3.1;
const BODY = 1.15;
const NOSE = 1.75;

const approach = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

/**
 * One small step of arcade driving: quick to respond, hard to spin, slides when asked to.
 * Returns how hard the car hit a kerb or an exhibit (0 when it did not).
 */
export function stepCar(car: CarState, input: DriveInput, dt: number): number {
  let sin = Math.sin(car.heading);
  let cos = Math.cos(car.heading);
  let forward = car.vx * sin + car.vz * cos;

  const pace = Math.min(1, Math.abs(forward) / TOP_SPEED);
  car.steer = approach(car.steer, input.steer, input.steer ? 7 : 11, dt);
  // Less lock at speed, so a tap on a key is a lane change and not a spin.
  const lock = 0.62 - 0.47 * Math.pow(pace, 0.55) + (input.handbrake ? 0.12 : 0);
  const turn = (forward / WHEELBASE) * Math.tan(car.steer * lock);
  car.heading += Math.max(-2.3, Math.min(2.3, turn)) * dt;

  sin = Math.sin(car.heading);
  cos = Math.cos(car.heading);
  forward = car.vx * sin + car.vz * cos;
  let side = car.vx * cos - car.vz * sin;

  const top = input.boost ? BOOST_SPEED : TOP_SPEED;
  if (input.throttle > 0) {
    // Braking out of reverse is stronger than pulling away.
    const pull = forward < 0 ? 26 : (input.boost ? 21 : 14) * Math.max(0, 1 - (forward / top) ** 2);
    forward += pull * input.throttle * dt;
  } else if (input.throttle < 0) {
    forward += (forward > 0.4 ? 28 : 9 * Math.max(0, 1 + forward / REVERSE_SPEED)) * input.throttle * dt;
  }
  const drag = input.throttle === 0 ? 0.75 : 0.06;
  forward = approach(forward, 0, drag + (input.handbrake ? 1.1 : 0) + (forward > top ? 0.9 : 0), dt);
  if (input.throttle === 0 && Math.abs(forward) < 0.15) forward = 0;
  side = approach(side, 0, input.handbrake ? 1.9 : 8.5, dt);

  car.vx = forward * sin + side * cos;
  car.vz = forward * cos - side * sin;
  car.x += car.vx * dt;
  car.z += car.vz * dt;

  let impact = 0;
  for (const end of [NOSE, -NOSE]) {
    const px = car.x + sin * end;
    const pz = car.z + cos * end;
    const depth = edgeDistance(px, pz) + BODY;
    if (depth <= 0) continue;
    const e = 0.15;
    let nx = edgeDistance(px + e, pz) - edgeDistance(px - e, pz);
    let nz = edgeDistance(px, pz + e) - edgeDistance(px, pz - e);
    const size = Math.hypot(nx, nz);
    if (size < 1e-6) continue;
    nx /= size;
    nz /= size;
    car.x -= nx * depth;
    car.z -= nz * depth;
    if (end * input.throttle > 0) {
      // Pushing against a wall swings the car along it (the way it is steering, if square on).
      const lean = nx * cos - nz * sin;
      const way = Math.abs(lean) > 0.25 || !input.steer ? -Math.sign(lean || 1) : Math.sign(input.steer);
      car.heading += way * Math.sign(end) * 1.9 * Math.min(1, 1.15 - Math.abs(lean)) * dt;
    }
    const into = car.vx * nx + car.vz * nz;
    if (into <= 0) continue;
    // Lose what went into the wall, keep what runs along it, and turn the nose away.
    car.vx -= nx * into * 1.25;
    car.vz -= nz * into * 1.25;
    car.vx *= 1 - 0.35 * dt;
    car.vz *= 1 - 0.35 * dt;
    car.heading += (nx * cos - nz * sin) * -Math.sign(end) * Math.min(0.05, into * 0.004);
    impact = Math.max(impact, into);
  }

  car.speed = car.vx * Math.sin(car.heading) + car.vz * Math.cos(car.heading);
  car.slip = car.vx * Math.cos(car.heading) - car.vz * Math.sin(car.heading);
  rest(car, dt);
  return impact;
}

/** Sits the car on the ground, nose up or down with the slope. */
export function rest(car: CarState, dt: number) {
  const sin = Math.sin(car.heading) * NOSE;
  const cos = Math.cos(car.heading) * NOSE;
  const front = groundHeight(car.x + sin, car.z + cos);
  const back = groundHeight(car.x - sin, car.z - cos);
  car.y = approach(car.y, (front + back) / 2, 18, dt);
  car.pitch = approach(car.pitch, Math.atan2(front - back, NOSE * 2), 10, dt);
}
