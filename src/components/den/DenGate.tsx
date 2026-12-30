"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { DEN_HASH, onOpenDen, type DenOpening } from "@/den/open";

const DenMode = dynamic(() => import("@/components/den/DenMode"), { ssr: false });

/** Waits for the word in the hero, or a visit to `/#den`. Until then none of the Den is loaded. */
export default function DenGate() {
  const [opening, setOpening] = useState<DenOpening | null>(null);

  useEffect(() => {
    const fromLink = () => {
      if (window.location.hash === DEN_HASH) setOpening({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    };
    // A beat after load, so the page is on screen before it gives way.
    const timer = setTimeout(fromLink, 900);
    window.addEventListener("hashchange", fromLink);
    const stop = onOpenDen(setOpening);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", fromLink);
      stop();
    };
  }, []);

  if (!opening) return null;
  return <DenMode from={opening} onClosed={() => setOpening(null)} />;
}
