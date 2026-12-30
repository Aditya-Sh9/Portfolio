"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import type { DriveInput } from "@/den/driving";
import type { Den } from "@/den/world";

const PAD = "grid touch-none place-items-center border-2 border-silver/50 bg-ink/60 font-display text-xl tracking-wide text-bone select-none active:border-accent active:bg-accent/40";

/** Thumb controls for touch screens. Each pad holds its value while a finger is on it. */
export default function DenTouch({ den, onMove }: { den: RefObject<Den | null>; onMove: () => void }) {
  const pad = (label: string, className: string, change: Partial<DriveInput>, children: ReactNode) => {
    const set = (on: boolean) => {
      const touch = den.current?.touch;
      if (!touch) return;
      if (change.throttle !== undefined) touch.throttle = on ? change.throttle : 0;
      if (change.steer !== undefined) touch.steer = on ? change.steer : 0;
      if (change.handbrake) touch.handbrake = on;
      if (change.boost) touch.boost = on;
      if (on) onMove();
    };
    return (
      <button
        type="button"
        aria-label={label}
        className={`${PAD} ${className}`}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          set(true);
        }}
        onPointerUp={() => set(false)}
        onPointerCancel={() => set(false)}
        onLostPointerCapture={() => set(false)}
        onContextMenu={(event) => event.preventDefault()}
      >
        {children}
      </button>
    );
  };

  return (
    <div className="den-hud pointer-events-none absolute inset-x-0 bottom-0 hidden items-end justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pointer-coarse:flex [&_button]:pointer-events-auto">
      <div className="flex gap-2">
        {pad("Steer left", "size-18", { steer: 1 }, <ChevronLeft aria-hidden size={34} />)}
        {pad("Steer right", "size-18", { steer: -1 }, <ChevronRight aria-hidden size={34} />)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {pad("Drift", "h-12 w-18", { handbrake: true }, "Drift")}
        {pad("Boost", "h-12 w-18", { throttle: 1, boost: true }, "Boost")}
        {pad("Brake and reverse", "h-18 w-18", { throttle: -1 }, "Brake")}
        {pad("Drive forward", "h-18 w-18", { throttle: 1 }, "Go")}
      </div>
    </div>
  );
}
