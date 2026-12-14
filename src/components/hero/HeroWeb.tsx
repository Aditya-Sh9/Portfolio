"use client";

import { type HeroSceneLoader, useHeroScene } from "@/animations/scene3d/use-hero-scene";
import CornerWeb from "@/components/ui/CornerWeb";

const loadWeb: HeroSceneLoader = async (host, { token, onLost }) => {
  const { createWebScene } = await import("@/animations/scene3d/web-scene");
  return createWebScene(host, {
    thread: token("--color-silver"),
    lit: token("--color-bone"),
    onLost,
  });
};

/**
 * The hero's corner web: flat SVG, upgraded to 3D where it suits (`useHeroScene`). The canvas
 * box is larger than the web itself, so pulled threads are never cut off.
 */
export default function HeroWeb() {
  const { rootRef, flatRef, hostRef } = useHeroScene(loadWeb);

  return (
    <div
      ref={rootRef}
      aria-hidden
      className="pointer-events-none absolute top-0 right-0 -z-10 size-52 md:size-[38rem]"
    >
      <div
        ref={flatRef}
        className="absolute top-0 right-0 size-52 transition-opacity duration-700 md:size-[30rem]"
      >
        <CornerWeb className="size-full text-silver/25" />
      </div>
      <div
        ref={hostRef}
        className="absolute inset-0 opacity-0 transition-opacity duration-700"
      />
    </div>
  );
}
