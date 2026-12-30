"use client";

import { useLenis } from "lenis/react";
import { Map as MapIcon, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createDebris, type Debris } from "@/animations/den/debris";
import DenMap from "@/components/den/DenMap";
import DenScene from "@/components/den/DenScene";
import DenTouch from "@/components/den/DenTouch";
import { stationById, type StationId } from "@/den/layout";
import { DEN_HASH, type DenOpening } from "@/den/open";
import { createSound, type DenSound } from "@/den/sound";
import type { DenAction, DenTouchEvent } from "@/den/stations";
import { createDen, type Den, type Mode, type Quality, type Shot } from "@/den/world";

const SEEN = "den-seen";
const MUTED = "den-muted";
/** `sessionStorage` throws in some private modes; the Den works without it. */
const recall = (key: string) => {
  try {
    return sessionStorage.getItem(key) !== null;
  } catch {
    return false;
  }
};
const remember = (key: string, on: boolean) => {
  try {
    if (on) sessionStorage.setItem(key, "1");
    else sessionStorage.removeItem(key);
  } catch {}
};

/** Graphics built into the processor (or no graphics chip at all), by the names browsers report. */
const WEAK_GPU = /swiftshader|llvmpipe|basic render|intel.*(hd|uhd|iris)|radeon(\(tm\))?( vega \d+)?( \d{3}m)?( graphics| \(|$)|mali|powervr/i;

function gpuName() {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return "";
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return name;
}

/** Where to start. The picture then sharpens or softens by itself to stay smooth (see `adapt`). */
function pickQuality(): Quality {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const cores = navigator.hardwareConcurrency || 4;
  if (WEAK_GPU.test(gpuName())) return "low";
  if (coarse) return cores >= 8 ? "medium" : "low";
  return cores >= 8 ? "high" : "medium";
}

const HUD_BUTTON =
  "pointer-events-auto inline-flex min-h-10 items-center gap-2 border-2 border-steel bg-ink/80 px-3 text-xs font-bold tracking-widest text-silver uppercase transition-colors duration-150 hover:border-accent hover:text-bone pointer-coarse:min-h-11";

type Props = { from: DenOpening; onClosed: () => void };

/**
 * The other version of the site. Drops the page, builds the cave behind the fall, then hands over
 * the car. Everything 3D lives in `src/den`; this file is the overlay, the keys and the order of
 * events. On the way out the same pieces climb back and the page is exactly as it was.
 */
export default function DenMode({ from, onClosed }: Props) {
  const lenis = useLenis();
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const den = useRef<Den | null>(null);
  const sound = useRef<DenSound | null>(null);
  const debris = useRef<Debris | null>(null);
  const [mode, setMode] = useState<Mode>("loading");
  const [progress, setProgress] = useState(0);
  const [near, setNear] = useState<StationId | null>(null);
  const [station, setStation] = useState<StationId | null>(null);
  const [map, setMap] = useState(false);
  const [muted, setMuted] = useState(() => recall(MUTED));
  const [failed, setFailed] = useState(false);
  const [moved, setMoved] = useState(false);
  const touched = useRef(new Set<(event: DenTouchEvent) => void>());
  const closing = useRef(false);
  const closed = useRef(onClosed);
  useEffect(() => {
    closed.current = onClosed;
  }, [onClosed]);

  // The page underneath is hidden and unreachable while the Den is open.
  useEffect(() => {
    const overlay = root.current;
    if (!overlay) return;
    const page = [...document.body.children].filter((node): node is HTMLElement => node instanceof HTMLElement && node !== overlay && !node.inert);
    page.forEach((node) => (node.inert = true));
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    lenis?.stop();
    overlay.focus({ preventScroll: true });
    return () => {
      page.forEach((node) => (node.inert = false));
      document.documentElement.style.overflow = overflow;
      lenis?.start();
    };
  }, [lenis]);

  useEffect(() => {
    const overlay = root.current;
    const host = stage.current;
    if (!overlay || !host) return;
    let gone = false;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const noise = createSound();
    noise.setOn(!recall(MUTED));
    noise.resume();
    sound.current = noise;
    // Sound may still be blocked when the Den was opened by a link: the first key or tap frees it.
    const wake = () => noise.resume();
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);

    const shadow = (opacity: number[], duration: number, delay = 0) =>
      overlay.animate(opacity.map((o) => ({ backgroundColor: `rgb(2 4 6 / ${o})` })), { duration, delay, fill: "forwards", easing: "ease-in" });

    let landed: Promise<unknown>;
    if (calm) landed = shadow([0, 1], 350).finished;
    else {
      const pieces = createDebris(overlay);
      debris.current = pieces;
      document.documentElement.dataset.den = "falling";
      noise.boom();
      landed = Promise.all([pieces.fall(from), shadow([0, 1], 1300, 350).finished]).then(() => pieces.remove());
    }

    const build = async () => {
      // Two frames first, so the fall has started before the heavy work does.
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const world = await createDen(host, {
        quality: pickQuality(),
        calm,
        sound: noise,
        onProgress: setProgress,
        onMode: setMode,
        onNear: setNear,
        onArrive: setStation,
        onTouch: (event) => touched.current.forEach((listener) => listener(event)),
        onLost: () => setFailed(true),
      });
      await landed;
      if (gone) return world.destroy();
      den.current = world;
      document.documentElement.dataset.den = "open";
      world.begin();
      if (recall(SEEN)) world.skip();
      remember(SEEN, true);
      host.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 500 : 900, fill: "forwards" });
    };
    build().catch((error) => {
      console.error("The Den could not open", error);
      if (!gone) setFailed(true);
    });

    return () => {
      gone = true;
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      den.current?.destroy();
      den.current = null;
      debris.current?.remove();
      noise.destroy();
      delete document.documentElement.dataset.den;
      // The page is reachable again by now, so (a moment later, once it is drawn) hand the keyboard back to where it came from.
      setTimeout(() => document.querySelector<HTMLElement>("[data-den-word]")?.focus({ preventScroll: true }), 60);
    };
    // Opened once per visit; the starting point never changes while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leave = useCallback(async () => {
    if (closing.current) return;
    closing.current = true;
    setMap(false);
    setStation(null);
    const overlay = root.current;
    const host = stage.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (den.current && !failed) {
      const fade = host?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: calm ? 300 : 2100, fill: "forwards" });
      await Promise.race([Promise.all([den.current.leave(), fade?.finished]), new Promise((done) => setTimeout(done, 3000))]);
      den.current.destroy();
      den.current = null;
    }
    if (overlay) {
      // A fresh copy: the window may have changed size since the fall. The page has to be visible
      // while it is measured; it is hidden again before anything is painted.
      delete document.documentElement.dataset.den;
      const pieces = calm ? null : createDebris(overlay);
      debris.current = pieces;
      document.documentElement.dataset.den = "rising";
      const light = overlay.animate([{ backgroundColor: "rgb(2 4 6 / 1)" }, { backgroundColor: "rgb(2 4 6 / 0)" }], { duration: calm ? 300 : 1100, fill: "forwards" });
      await Promise.all([pieces?.rise(), light.finished]);
    }
    if (window.location.hash === DEN_HASH) history.replaceState(history.state, "", window.location.pathname + window.location.search);
    closed.current();
  }, [failed]);

  const visit = useCallback((id: StationId) => {
    setMap(false);
    den.current?.visit(id);
  }, []);
  const travel = useCallback((id: StationId) => {
    setMap(false);
    setStation(null);
    den.current?.travel(id);
  }, []);
  const resume = useCallback(() => {
    setStation(null);
    den.current?.resume();
    root.current?.focus({ preventScroll: true });
  }, []);
  const act = useCallback((action: DenAction) => {
    if (station) den.current?.act(station, action);
    sound.current?.tick();
  }, [station]);
  const shot = useCallback((next: Shot | null) => den.current?.shot(next), []);
  const listen = useCallback((listener: (event: DenTouchEvent) => void) => {
    touched.current.add(listener);
    return () => void touched.current.delete(listener);
  }, []);
  const inset = useCallback((right: number, bottom: number) => den.current?.inset(right, bottom), []);

  const mute = () => {
    sound.current?.setOn(muted);
    remember(MUTED, !muted);
    setMuted(!muted);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const typing = event.target instanceof HTMLElement && event.target.closest("input, textarea") !== null;
      if (event.key === "Escape") {
        if (mode === "intro") den.current?.skip();
        else if (map) setMap(false);
        else if (station) resume();
        else if (mode === "drive" || mode === "travel") setMap(true);
        else if (failed || mode === "loading") void leave();
        return;
      }
      if (typing) return;
      if (mode === "intro" && (event.key === "Enter" || event.key === " ")) den.current?.skip();
      if (/^(w|a|s|d|arrow)/i.test(event.key) && mode === "drive") setMoved(true);
      if (event.key.toLowerCase() === "m" && (mode === "drive" || mode === "travel" || mode === "visit")) setMap((open) => !open);
      if (event.key.toLowerCase() === "e" && near && mode === "drive" && !map) visit(near);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, map, station, near, failed, leave, resume, visit]);

  // Drag anywhere on the picture to look around the car.
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const driving = mode === "drive" || mode === "travel";
  const nearby = near && mode === "drive" ? stationById(near) : null;

  return createPortal(
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label="The Den, a 3D version of this portfolio"
      tabIndex={-1}
      data-accent="red"
      data-lenis-prevent
      className="fixed inset-0 z-[200] overflow-hidden outline-none select-none"
    >
      <div
        ref={stage}
        className="absolute inset-0 cursor-grab touch-none opacity-0 active:cursor-grabbing"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          // At a station the things themselves can be handled; on the road a drag looks around.
          if (mode === "visit") den.current?.point("down", event.clientX, event.clientY);
          else drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          if (mode === "visit") {
            const hit = den.current?.point("move", event.clientX, event.clientY);
            event.currentTarget.style.cursor = hit ? "pointer" : "default";
            return;
          }
          event.currentTarget.style.cursor = "";
          const last = drag.current;
          if (!last || last.id !== event.pointerId) return;
          den.current?.look(event.clientX - last.x, event.clientY - last.y);
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          drag.current = null;
          if (mode === "visit") den.current?.point("up", event.clientX, event.clientY);
        }}
        onPointerCancel={(event) => {
          drag.current = null;
          if (mode === "visit") den.current?.point("up", event.clientX, event.clientY);
        }}
      />

      {failed ? (
        <div className="absolute inset-0 grid place-items-center bg-ink p-6 text-center">
          <div className="max-w-sm">
            <p className="font-display text-5xl tracking-wide">The Den stayed shut</p>
            <p className="mt-3 text-silver">This browser or graphics card could not draw it. Everything in it is on the normal site too.</p>
            <button type="button" autoFocus onClick={leave} className={`${HUD_BUTTON} mt-6`}>
              Back to surface
            </button>
          </div>
        </div>
      ) : (
        <>
          {mode === "loading" && (
            <div className="den-loading absolute inset-x-0 bottom-[18%] mx-auto w-56 text-center">
              <p className="font-display text-3xl tracking-widest text-bone" aria-hidden>
                Falling
              </p>
              <div role="progressbar" aria-label="Loading the Den" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} className="mt-3 h-0.5 bg-steel">
                <div className="h-full origin-left bg-accent transition-transform duration-300" style={{ transform: `scaleX(${progress})` }} />
              </div>
            </div>
          )}

          {mode === "intro" && (
            <button type="button" onClick={() => den.current?.skip()} className={`${HUD_BUTTON} absolute right-4 bottom-4 md:right-6 md:bottom-6`}>
              Skip
            </button>
          )}

          {(driving || mode === "visit") && (
            <div className="den-hud pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 md:p-6">
              <p className="font-display text-3xl leading-none tracking-wide text-bone">
                The Den
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => setMap(true)} className={HUD_BUTTON}>
                  <MapIcon aria-hidden size={16} />
                  Map
                </button>
                <button type="button" onClick={mute} aria-pressed={muted} aria-label="Mute" className={HUD_BUTTON}>
                  {muted ? <VolumeX aria-hidden size={16} /> : <Volume2 aria-hidden size={16} />}
                </button>
                <button type="button" onClick={leave} className={HUD_BUTTON}>
                  <X aria-hidden size={16} />
                  <span className="max-sm:sr-only">Back to surface</span>
                </button>
              </div>
            </div>
          )}

          {driving && !map && (
            <>
              <DenGauges den={den} />
              {!moved && (
                <p className="den-hud pointer-events-none absolute inset-x-0 bottom-28 text-center text-sm text-silver pointer-coarse:hidden">
                  <kbd className="den-key">W</kbd> <kbd className="den-key">A</kbd> <kbd className="den-key">S</kbd> <kbd className="den-key">D</kbd> or arrows to drive, <kbd className="den-key">Shift</kbd> boost, <kbd className="den-key">Space</kbd> drift
                </p>
              )}
              <DenTouch den={den} onMove={() => setMoved(true)} />
              {nearby && (
                <div className="den-hud pointer-events-none absolute inset-x-0 bottom-10 flex justify-center pointer-coarse:portrait:bottom-44 pointer-coarse:landscape:bottom-6">
                  <button
                    type="button"
                    onClick={() => visit(nearby.id)}
                    className="pointer-events-auto inline-flex min-h-12 items-center gap-3 border-2 border-bone bg-ink/85 px-5 font-display text-2xl tracking-wide text-bone shadow-brutal-sm transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
                  >
                    <kbd className="den-key pointer-coarse:hidden">E</kbd>
                    {nearby.name}
                  </button>
                </div>
              )}
            </>
          )}
          <p role="status" className="sr-only">
            {mode === "travel" ? "Driving there" : nearby ? `Near ${nearby.name}. Press E to stop here.` : ""}
          </p>

          {mode === "visit" && station && !map && <DenScene key={station} id={station} onAct={act} onShot={shot} onInset={inset} listen={listen} onClose={resume} onTravel={travel} />}
          {map && <DenMap den={den} current={station} onTravel={travel} onClose={() => setMap(false)} onLeave={leave} />}
        </>
      )}
    </div>,
    document.body,
  );
}

/** Speed and heading, written straight to the page every frame. */
function DenGauges({ den }: { den: React.RefObject<Den | null> }) {
  const speed = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    let shown = -1;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const now = den.current?.telemetry;
      if (!now || !speed.current || !bar.current) return;
      const value = Math.round(now.speed * 5.2);
      if (value === shown) return;
      shown = value;
      speed.current.textContent = String(value);
      bar.current.style.transform = `scaleX(${Math.min(1, value / 200)})`;
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [den]);
  return (
    <div aria-hidden className="den-hud pointer-events-none absolute bottom-6 left-6 pointer-coarse:top-16 pointer-coarse:bottom-auto pointer-coarse:left-4">
      <p className="font-display text-6xl leading-none tabular-nums pointer-coarse:text-4xl">
        <span ref={speed}>0</span>
        <span className="ml-2 text-xl text-silver">km/h</span>
      </p>
      <div className="mt-2 h-1 w-40 bg-steel pointer-coarse:w-24">
        <div ref={bar} className="h-full origin-left bg-accent" style={{ transform: "scaleX(0)" }} />
      </div>
    </div>
  );
}
