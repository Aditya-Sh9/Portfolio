"use client";

import { useRef } from "react";
import { gsap, useGSAP } from "@/animations/gsap";

/** Wide screen, a mouse or trackpad, and no request for reduced motion. */
const WANTS_3D =
  "(min-width: 768px) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

export type HeroScene = {
  /** `width` and `height` are the canvas box; `size` is the flat drawing it replaces. */
  resize(width: number, height: number, size: number): void;
  /** Pointer position in canvas pixels, or null when it has left. */
  point(x: number | null, y?: number): void;
  tick(deltaMs: number): void;
  destroy(): void;
};

export type HeroSceneTools = {
  /** Read a design token from the page. */
  token: (name: string) => string;
  /** The graphics context was taken away: show the flat drawing again. */
  onLost: () => void;
};

export type HeroSceneLoader = (
  host: HTMLElement,
  tools: HeroSceneTools,
) => Promise<HeroScene | null>;

/**
 * Swaps a flat drawing for a 3D one. The flat one is what the page ships with; where the device
 * suits it, the scene is fetched once the browser is idle, drawn into `hostRef`, and takes its
 * place. Anything that stops that (phone, reduced motion, no WebGL, a failed download) simply
 * leaves the flat drawing up. `load` must be stable (declare it outside the component).
 */
export function useHeroScene(load: HeroSceneLoader) {
  const rootRef = useRef<HTMLDivElement>(null);
  const flatRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      const flat = flatRef.current;
      const host = hostRef.current;
      if (!root || !flat || !host) return;

      const mm = gsap.matchMedia();
      mm.add(WANTS_3D, () => {
        let disposed = false;
        let teardown = () => {};

        const start = async () => {
          const styles = getComputedStyle(document.documentElement);
          const showFlat = (show: boolean) => {
            flat.style.opacity = show ? "1" : "0";
            host.style.opacity = show ? "0" : "1";
          };
          const scene = await load(host, {
            token: (name) => styles.getPropertyValue(name).trim(),
            onLost: () => showFlat(true),
          });
          if (!scene) return;
          if (disposed) {
            scene.destroy();
            return;
          }

          const resize = new ResizeObserver(() => {
            scene.resize(host.clientWidth, host.clientHeight, flat.offsetWidth);
          });
          resize.observe(host);
          resize.observe(flat);

          // Run only while it can be seen, on the frame Lenis and the dust already use.
          let onScreen = true;
          let running = false;
          const tick = (_time: number, deltaMs: number) => scene.tick(deltaMs);
          const sync = () => {
            const shouldRun = onScreen && !document.hidden;
            if (shouldRun === running) return;
            running = shouldRun;
            if (shouldRun) gsap.ticker.add(tick);
            else gsap.ticker.remove(tick);
          };
          const intersection = new IntersectionObserver(([entry]) => {
            onScreen = entry.isIntersecting;
            sync();
          });
          intersection.observe(root);
          document.addEventListener("visibilitychange", sync);

          const onPointerMove = (event: PointerEvent) => {
            if (!running || event.pointerType === "touch") return;
            const box = host.getBoundingClientRect();
            scene.point(event.clientX - box.left, event.clientY - box.top);
          };
          const onPointerLeave = () => scene.point(null);
          window.addEventListener("pointermove", onPointerMove, { passive: true });
          document.documentElement.addEventListener("pointerleave", onPointerLeave);

          sync();
          showFlat(false);

          teardown = () => {
            if (running) gsap.ticker.remove(tick);
            resize.disconnect();
            intersection.disconnect();
            document.removeEventListener("visibilitychange", sync);
            window.removeEventListener("pointermove", onPointerMove);
            document.documentElement.removeEventListener("pointerleave", onPointerLeave);
            scene.destroy();
            showFlat(true);
          };
        };

        const run = () => void start().catch(() => {});
        // Safari has no requestIdleCallback.
        const idle = "requestIdleCallback" in window;
        const handle = idle
          ? window.requestIdleCallback(run, { timeout: 2000 })
          : window.setTimeout(run, 600);

        return () => {
          disposed = true;
          if (idle) window.cancelIdleCallback(handle);
          else window.clearTimeout(handle);
          teardown();
        };
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return { rootRef, flatRef, hostRef };
}
