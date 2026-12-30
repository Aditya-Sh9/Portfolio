"use client";

import { useEffect, useRef, type RefObject } from "react";
import { LINK_STYLES } from "@/components/ui/ExternalLink";
import { ROADS, STATIONS, type StationId } from "@/den/layout";
import type { Den } from "@/den/world";

type Props = {
  den: RefObject<Den | null>;
  current: StationId | null;
  onTravel: (id: StationId) => void;
  onClose: () => void;
  onLeave: () => void;
};

const SIZE = 184;
/** Seen from above with the way you first face at the top: +z up, +x to the left. */
const at = (x: number, z: number) => [SIZE / 2 - x, SIZE / 2 - z] as const;

/** The whole place on one sheet: pick a stop and the car drives itself there. */
export default function DenMap({ den, current, onTravel, onClose, onLeave }: Props) {
  const car = useRef<SVGGElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const now = den.current?.telemetry;
      if (!now || !car.current) return;
      const [x, y] = at(now.x, now.z);
      car.current.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${((-now.heading * 180) / Math.PI).toFixed(1)})`);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [den]);

  return (
    <div className="den-map absolute inset-0 overflow-y-auto bg-ink/90 p-4 md:p-10">
      <div className="mx-auto grid min-h-full max-w-5xl content-center gap-8 md:grid-cols-[minmax(0,1fr)_19rem] md:items-center">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden className="mx-auto w-full max-w-[min(100%,74svh)]">
          {ROADS.map((road) => (
            <polyline
              key={`${road.from}-${road.to}`}
              points={road.points.map((p) => at(p.x, p.z).map((n) => n.toFixed(1)).join(",")).join(" ")}
              className="fill-none stroke-steel"
              strokeWidth={5}
            />
          ))}
          {STATIONS.map((station) => {
            const [x, y] = at(station.x, station.z);
            const here = station.id === current;
            return (
              <g key={station.id} onClick={() => onTravel(station.id)} className="group cursor-pointer">
                <circle cx={x} cy={y} r={station.radius * 0.72} strokeWidth={1.2} className={`fill-charcoal transition-colors duration-150 group-hover:stroke-accent ${here ? "stroke-accent" : "stroke-silver"}`} />
                <text x={x} y={y + station.radius * 0.72 + 7.5} textAnchor="middle" paintOrder="stroke" strokeWidth={2.4} className="fill-bone stroke-ink font-display text-[7px] tracking-wide">
                  {station.name}
                </text>
              </g>
            );
          })}
          <g ref={car}>
            <path d="M0 -5.4 L3.6 4 L0 2 L-3.6 4 Z" className="fill-accent stroke-ink" strokeWidth={0.8} />
          </g>
        </svg>

        <div>
          <h2 ref={heading} tabIndex={-1} className="font-display text-5xl leading-none tracking-wide outline-none">
            Where to?
          </h2>
          <ul className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-1">
            {STATIONS.map((station) => (
              <li key={station.id}>
                <button
                  type="button"
                  onClick={() => onTravel(station.id)}
                  aria-current={station.id === current || undefined}
                  className="flex min-h-10 w-full items-center border-l-2 border-steel px-3 text-left text-silver transition-colors duration-150 hover:border-accent hover:text-bone aria-[current]:border-accent aria-[current]:text-bone pointer-coarse:min-h-11"
                >
                  {station.name}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" onClick={onClose} className={LINK_STYLES.primary}>
              Close map
            </button>
            <button type="button" onClick={onLeave} className={LINK_STYLES.secondary}>
              Back to surface
            </button>
          </div>
          {/* The licence asks for this line; keep it visible. */}
          <p className="mt-8 text-xs leading-relaxed text-silver">
            Car adapted from{" "}
            <a className="underline hover:text-bone" href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept" target="_blank" rel="noopener noreferrer">
              Car Concept
            </a>{" "}
            by Eric Chadwick, Darmstadt Graphics Group,{" "}
            <a className="underline hover:text-bone" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
              CC BY 4.0
            </a>
            , with changes. Rocks and props from{" "}
            <a className="underline hover:text-bone" href="https://polyhaven.com" target="_blank" rel="noopener noreferrer">
              Poly Haven
            </a>
            , CC0.
          </p>
        </div>
      </div>
    </div>
  );
}
