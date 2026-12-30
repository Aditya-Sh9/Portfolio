import type { CarState } from "./driving";

/**
 * Every sound in the Den, made on the spot with Web Audio: no files to load or license. The engine
 * is a stack of oscillators at the firing rate, pushed through soft clipping and a filter that opens
 * with the throttle; all of it feeds one long stone echo.
 */
export type DenSound = {
  /** Browsers only allow sound after a click or key press. */
  resume(): void;
  setOn(on: boolean): void;
  ignite(): void;
  drive(car: CarState, throttle: number, boost: boolean, delta: number): void;
  /** 0 to 1: how close the waterfall is. */
  water(level: number): void;
  hit(strength: number): void;
  clank(): void;
  boom(): void;
  whoosh(): void;
  tick(): void;
  destroy(): void;
};

const GEARS = [0, 7, 13, 20, 28, 40];

export function createSound(): DenSound {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0;
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 8;
  master.connect(limiter).connect(context.destination);

  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const echo = context.createConvolver();
  const tailLength = context.sampleRate * 3;
  const impulse = context.createBuffer(2, tailLength, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    let low = 0;
    for (let i = 0; i < tailLength; i++) {
      // Stone swallows the highs first, so the tail gets darker as it fades.
      const t = i / tailLength;
      low += (Math.random() * 2 - 1 - low) * (0.5 - 0.42 * t);
      data[i] = low * (1 - t) ** 2.6;
    }
  }
  echo.buffer = impulse;
  const wet = context.createGain();
  wet.gain.value = 0.5;
  echo.connect(wet).connect(master);
  const out = (node: AudioNode, send = 1) => {
    node.connect(master);
    const amount = context.createGain();
    amount.gain.value = send;
    node.connect(amount).connect(echo);
  };

  const engine = context.createGain();
  engine.gain.value = 0;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 1.1;
  const clip = context.createWaveShaper();
  const curve = new Float32Array(512);
  for (let i = 0; i < 512; i++) curve[i] = Math.tanh((i / 256 - 1) * 2.6);
  clip.curve = curve;
  const drive = context.createGain();
  drive.gain.value = 0.55;
  drive.connect(clip).connect(filter).connect(engine);
  out(engine, 0.5);
  const voices = ([["sawtooth", 1, 0.5, 0], ["sawtooth", 1.006, 0.35, 0], ["square", 0.5, 0.55, 0], ["triangle", 0.25, 0.6, 0], ["sawtooth", 2.01, 0.14, 0]] as const).map(([type, ratio, level]) => {
    const osc = context.createOscillator();
    osc.type = type;
    const gain = context.createGain();
    gain.gain.value = level;
    osc.connect(gain).connect(drive);
    osc.start();
    return { osc, ratio };
  });
  // A slow throb at the crank's own speed gives it weight at idle.
  const throb = context.createOscillator();
  const throbDepth = context.createGain();
  throbDepth.gain.value = 0.16;
  throb.connect(throbDepth).connect(drive.gain);
  throb.start();

  const hiss = (type: BiquadFilterType, frequency: number, q: number, send: number) => {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const band = context.createBiquadFilter();
    band.type = type;
    band.frequency.value = frequency;
    band.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(band).connect(gain);
    out(gain, send);
    source.start(0, Math.random());
    return { band, gain };
  };
  const intake = hiss("bandpass", 900, 0.8, 0.3);
  const wind = hiss("lowpass", 500, 0.4, 0.1);
  const skid = hiss("bandpass", 1500, 5, 0.6);
  const falls = hiss("lowpass", 850, 0.3, 0.25);
  const cave = hiss("lowpass", 130, 0.6, 0.2);
  cave.gain.gain.value = 0.16;
  const whine = context.createOscillator();
  const whineGain = context.createGain();
  whineGain.gain.value = 0;
  whine.connect(whineGain);
  out(whineGain, 0.4);
  whine.start();

  let on = true;
  let running = false;
  let rpm = 0;
  let gear = 1;
  let shift = 0;

  const ease = (param: AudioParam, value: number, time = 0.05) => param.setTargetAtTime(value, context.currentTime, time);
  const burst = (frequency: number, q: number, level: number, seconds: number, type: BiquadFilterType = "bandpass", endFrequency = frequency) => {
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noise;
    const band = context.createBiquadFilter();
    band.type = type;
    band.Q.value = q;
    band.frequency.setValueAtTime(frequency, now);
    band.frequency.exponentialRampToValueAtTime(endFrequency, now + seconds);
    const gain = context.createGain();
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + seconds);
    source.connect(band).connect(gain);
    out(gain, 0.9);
    source.start(now, Math.random());
    source.stop(now + seconds);
  };
  const tone = (frequency: number, level: number, seconds: number, end = frequency, type: OscillatorType = "sine") => {
    const now = context.currentTime;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    osc.frequency.exponentialRampToValueAtTime(end, now + seconds);
    const gain = context.createGain();
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + seconds);
    osc.connect(gain);
    out(gain, 0.8);
    osc.start(now);
    osc.stop(now + seconds);
  };

  let nextDrip = 3;
  const sound: DenSound = {
    resume() {
      void context.resume();
      ease(master.gain, on ? 0.85 : 0, 0.2);
    },
    setOn(value) {
      on = value;
      ease(master.gain, on ? 0.85 : 0, 0.08);
    },
    ignite() {
      running = true;
      rpm = 3800;
      burst(300, 1.2, 0.9, 0.5, "lowpass", 90);
      tone(62, 0.5, 0.7, 34);
    },
    drive(car, throttle, boost, delta) {
      const speed = Math.abs(car.speed);
      if (speed > GEARS[gear] * 0.97 && gear < GEARS.length - 1) {
        gear++;
        shift = 0.14;
        if (running && throttle > 0) burst(420, 0.8, 0.16, 0.12, "lowpass", 160);
      } else if (gear > 1 && speed < GEARS[gear - 1] * 0.72) gear--;
      shift = Math.max(0, shift - delta);
      const low = GEARS[gear - 1] * 0.45;
      const within = Math.min(1.1, Math.max(0, (speed - low) / (GEARS[gear] - low)));
      const free = throttle > 0 && speed < 1 ? 2600 : 0;
      const goal = 850 + within * 5400 + free + (boost ? 500 : 0) - (shift > 0 ? 900 : 0);
      rpm += (goal - rpm) * (1 - Math.exp(-(goal > rpm ? 7 : 4) * delta));
      const fire = (Math.max(600, rpm) / 60) * 4;
      for (const { osc, ratio } of voices) ease(osc.frequency, fire * ratio, 0.02);
      ease(throb.frequency, fire / 8, 0.03);
      const load = Math.max(0, throttle) * (shift > 0 ? 0.25 : 1);
      ease(filter.frequency, 330 + rpm * 0.1 + load * (900 + rpm * 0.32), 0.05);
      ease(engine.gain, running ? 0.15 + load * 0.17 + within * 0.05 : 0, 0.07);
      ease(intake.gain.gain, running ? load * 0.05 * (0.4 + within) : 0, 0.08);
      ease(intake.band.frequency, 500 + rpm * 0.35, 0.05);
      ease(wind.gain.gain, Math.min(0.2, (speed / 38) ** 2 * 0.24), 0.15);
      ease(skid.gain.gain, Math.min(0.22, Math.max(0, Math.abs(car.slip) - 2.2) * 0.045), 0.04);
      ease(whine.frequency, 1100 + rpm * 0.55, 0.06);
      ease(whineGain.gain, running && boost && throttle > 0 ? 0.02 : 0, 0.15);

      nextDrip -= delta;
      if (nextDrip < 0) {
        nextDrip = 1.5 + Math.random() * 5;
        tone(900 + Math.random() * 900, 0.05, 0.09, 2200 + Math.random() * 600);
      }
    },
    water(level) {
      ease(falls.gain.gain, level * 0.3, 0.3);
      ease(falls.band.frequency, 450 + level * 1500, 0.3);
    },
    hit(strength) {
      const level = Math.min(1, strength / 14);
      burst(260, 0.8, 0.8 * level, 0.35, "lowpass", 70);
      burst(2300, 3, 0.2 * level, 0.18);
    },
    clank() {
      const base = 300 + Math.random() * 500;
      for (const ratio of [1, 2.76, 5.4]) tone(base * ratio, 0.05 / ratio, 0.35 + Math.random() * 0.3);
      burst(1800 + Math.random() * 1400, 2, 0.1, 0.09);
    },
    boom() {
      tone(90, 0.9, 1.9, 24);
      burst(500, 0.7, 0.9, 1.4, "lowpass", 50);
    },
    whoosh() {
      burst(240, 0.7, 0.55, 1.7, "bandpass", 1900);
    },
    tick() {
      tone(1400, 0.05, 0.05, 900, "triangle");
    },
    destroy() {
      void context.close();
    },
  };
  return sound;
}
