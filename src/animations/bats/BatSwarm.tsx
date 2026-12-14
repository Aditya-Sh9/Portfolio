"use client";

import { useEffect, useRef, useState } from "react";
import { playBatSwarm } from "@/animations/bats/bat-swarm";

const PLAYED_KEY = "bat-swarm-played";

function alreadyPlayed() {
  try {
    return sessionStorage.getItem(PLAYED_KEY) === "1";
  } catch {
    return false;
  }
}

function markPlayed() {
  try {
    sessionStorage.setItem(PLAYED_KEY, "1");
  } catch {
    // Storage blocked: it may simply play again next load.
  }
}

/**
 * The first-load signature: a swarm of bats swoops in, circles the screen once and clears in about
 * three seconds (engine in `bat-swarm.ts`). Once per browser session; never with reduced
 * motion. It is a decoration laid over the page, not a gate: the page is painted and usable
 * underneath the whole time (no pointer events, hidden from assistive tech), and the canvas is
 * removed when done.
 */
export default function BatSwarm() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    if (
      !el ||
      alreadyPlayed() ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDone(true);
      return;
    }
    return playBatSwarm(el, () => {
      markPlayed();
      setDone(true);
    });
  }, []);

  if (done) return null;
  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[80] h-full w-full"
    />
  );
}
