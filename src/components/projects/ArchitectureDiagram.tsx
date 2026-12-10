"use client";

import { Fragment, useId, useRef } from "react";
import {
  ChevronDown,
  Cpu,
  Database,
  Globe,
  Lock,
  Monitor,
  Server,
  type LucideIcon,
} from "lucide-react";
import { gsap, MOTION, MOTION_OK, useGSAP } from "@/animations/gsap";

export type ArchLayer = "client" | "core" | "service" | "data" | "external" | "auth";

export type ArchNode = {
  id: string;
  label: string;
  /** Deployment target or a short qualifier, e.g. "Railway", "stateless, decoupled". */
  detail?: string;
  layer: ArchLayer;
  /** Replaces the layer's default caption, e.g. "Desktop" where "API" would be wrong. */
  tag?: string;
};

export type ArchEdge = {
  from: string;
  to: string;
  /** What the relationship is, in the project's own words, e.g. "Prisma", "Socket.io broadcast". */
  label?: string;
  /** Default styling if omitted is the same as "sync". */
  kind?: "sync" | "async" | "auth";
};

type ArchitectureDiagramProps = {
  /** id of the node acting as the hub — usually the backend/API layer. */
  core: string;
  nodes: readonly ArchNode[];
  edges: readonly ArchEdge[];
};

const LAYER_ICON: Record<ArchLayer, LucideIcon> = {
  client: Monitor,
  core: Server,
  service: Cpu,
  data: Database,
  external: Globe,
  auth: Lock,
};

const LAYER_LABEL: Record<ArchLayer, string> = {
  client: "Client",
  core: "API",
  service: "Service",
  data: "Data",
  external: "External",
  auth: "Auth",
};


type Rect = { l: number; r: number; t: number; b: number; cx: number; cy: number };
type Pt = { x: number; y: number };

/** Evenly spaced anchor offsets along a side of the given length (centred, never touching corners). */
function spread(count: number, start: number, length: number, maxStep = 14): number[] {
  const mid = start + length / 2;
  if (count <= 1) return [mid];
  const step = Math.min(maxStep, Math.max(6, (length - 28) / (count - 1)));
  return Array.from({ length: count }, (_, i) => mid + (i - (count - 1) / 2) * step);
}

/** Orthogonal polyline with softly rounded corners. */
function roundedPath(points: Pt[], radius = 7): string {
  const pts = points.filter((p, i) => i === 0 || p.x !== points[i - 1].x || p.y !== points[i - 1].y);
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x},${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const r = Math.min(radius, Math.hypot(b.x - a.x, b.y - a.y) / 2, Math.hypot(c.x - b.x, c.y - b.y) / 2);
    const ux = Math.sign(b.x - a.x);
    const uy = Math.sign(b.y - a.y);
    const vx = Math.sign(c.x - b.x);
    const vy = Math.sign(c.y - b.y);
    d += ` L ${b.x - ux * r},${b.y - uy * r} Q ${b.x},${b.y} ${b.x + vx * r},${b.y + vy * r}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L ${last.x},${last.y}`;
}

/** Points along a polyline, as fractions of its total length. */
function pointAt(points: Pt[], fraction: number): Pt {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  let remaining = lengths.reduce((a, b) => a + b, 0) * fraction;
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      const t = lengths[i] === 0 ? 0 : remaining / lengths[i];
      return {
        x: points[i].x + (points[i + 1].x - points[i].x) * t,
        y: points[i].y + (points[i + 1].y - points[i].y) * t,
      };
    }
    remaining -= lengths[i];
  }
  return points[0];
}


/**
 * Lane index for each vertical run in a gutter so that no run crosses a neighbour's horizontal
 * lead-in. Runs that go up take outer lanes the lower their anchor is; runs that go down take
 * outer lanes the higher their anchor is.
 */
function orderLanes(items: { key: string; y1: number; y2: number }[]): Map<string, number> {
  const out = new Map<string, number>();
  const up = items.filter((e) => e.y2 < e.y1 - 1.5).sort((a, b) => a.y1 - b.y1);
  const down = items.filter((e) => e.y2 > e.y1 + 1.5).sort((a, b) => b.y1 - a.y1);
  up.forEach((e, i) => out.set(e.key, i));
  down.forEach((e, i) => out.set(e.key, i));
  return out;
}

/** Lane of a gutter free for a vertical run between y1 and y2 (greedy interval colouring). */
function takeLane(lanes: [number, number][][], y1: number, y2: number): number {
  const lo = Math.min(y1, y2) - 6;
  const hi = Math.max(y1, y2) + 6;
  for (let i = 0; i < lanes.length; i++) {
    if (lanes[i].every(([a, b]) => hi < a || lo > b)) {
      lanes[i].push([lo, hi]);
      return i;
    }
  }
  lanes.push([[lo, hi]]);
  return lanes.length - 1;
}

function edgeKey(edge: ArchEdge) {
  return `${edge.from}->${edge.to}`;
}

/**
 * Hub-and-spoke system diagram for a case study's Architecture section: the backend/API node
 * at the centre, client and satellite services drawn as measured, curved SVG connectors (the
 * same DOM-measurement technique a Magic UI-style "animated beam" uses, reimplemented natively
 * — GSAP entrance, no Framer Motion, no looping gradient). Node and edge data is written per
 * project in its .mdx file, the same convention Flow/Spec already use; this component only
 * knows how to lay pieces out and connect them, never invents what those pieces are.
 * Reduced motion / no JS: everything renders in its final state, just without the draw-in.
 */
export default function ArchitectureDiagram({
  core,
  nodes,
  edges,
}: ArchitectureDiagramProps) {
  const uid = useId().replace(/:/g, "");
  /** Scopes GSAP's string-selector queries ([data-arch-node]/[data-arch-label]) across the
   * whole panel, including the labelled-connections list that sits below the SVG diagram. */
  const panelRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef(new Map<string, HTMLDivElement>());
  const pathRefs = useRef(new Map<string, SVGPathElement>());
  const glowRefs = useRef(new Map<string, SVGPathElement>());
  const badgeRefs = useRef(new Map<string, SVGGElement>());

  const coreNode = nodes.find((n) => n.id === core);
  const clientNodes = nodes.filter((n) => n.layer === "client");
  const satelliteNodes = nodes.filter((n) => n.id !== core && n.layer !== "client");
  const stackedNodes = [...clientNodes, coreNode, ...satelliteNodes].filter(
    (n): n is ArchNode => Boolean(n),
  );

  const colIdx = (id: string) => {
    const n = nodes.find((x) => x.id === id);
    return !n ? -1 : id === core ? 1 : n.layer === "client" ? 0 : 2;
  };
  /** Headroom above / below the hub for client flows routed around it (satellites above the
   * hub's centre line are reached over the top, the rest underneath). */
  const satIds = satelliteNodes.map((n) => n.id);
  const bypassTargets = edges
    .filter((e) => {
      const a = colIdx(e.from);
      const b = colIdx(e.to);
      return Math.min(a, b) === 0 && Math.max(a, b) === 2;
    })
    .map((e) => satIds.indexOf(colIdx(e.from) === 2 ? e.from : e.to));
  const overCount = bypassTargets.filter((i) => i < Math.ceil(satIds.length / 2)).length;
  const underCount = bypassTargets.length - overCount;
  const padTop = overCount ? 36 + overCount * 14 : 0;
  const padBottom = underCount ? 36 + underCount * 14 : 0;
  const labelled = edges.filter((e) => e.label);

  useGSAP(
    () => {
      const container = containerRef.current;
      if (!container) return;

      const computeLayout = () => {
        const cRect = container.getBoundingClientRect();
        const rects = new Map<string, Rect>();
        nodeRefs.current.forEach((el, id) => {
          const r = el.getBoundingClientRect();
          const l = r.left - cRect.left;
          const t = r.top - cRect.top;
          rects.set(id, { l, r: l + r.width, t, b: t + r.height, cx: l + r.width / 2, cy: t + r.height / 2 });
        });

        const colOf = (id: string) => {
          const n = nodes.find((x) => x.id === id);
          return !n ? -1 : id === core ? 1 : n.layer === "client" ? 0 : 2;
        };
        type Info = { edge: ArchEdge; key: string; i: number; a: string; b: string; flip: boolean; type: "A" | "B" | "C" | "X" };
        const infos: Info[] = [];
        edges.forEach((edge, i) => {
          if (!rects.has(edge.from) || !rects.has(edge.to)) return;
          const cf = colOf(edge.from);
          const ct = colOf(edge.to);
          const lo = Math.min(cf, ct);
          const hi = Math.max(cf, ct);
          const type = cf === ct ? "X" : lo === 0 && hi === 1 ? "A" : lo === 1 && hi === 2 ? "B" : "C";
          // Routes are built left → right; `flip` reverses them so the arrowhead lands on `edge.to`.
          const flip = type !== "X" && cf > ct;
          infos.push({ edge, key: edgeKey(edge), i, ...(flip ? { a: edge.to, b: edge.from } : { a: edge.from, b: edge.to }), flip, type });
        });

        const pts = new Map<string, Pt[]>();
        const coreR = rects.get(core);
        const clients = nodes.filter((n) => colOf(n.id) === 0).map((n) => rects.get(n.id)!).filter(Boolean);
        const sats = nodes.filter((n) => colOf(n.id) === 2).map((n) => rects.get(n.id)!).filter(Boolean);
        const gutterL = coreR && clients.length ? { x0: Math.max(...clients.map((c) => c.r)), x1: coreR.l } : null;
        const gutterR = coreR && sats.length ? { x0: coreR.r, x1: Math.min(...sats.map((c) => c.l)) } : null;
        const step = (g: { x0: number; x1: number } | null, lanes: number) =>
          g ? Math.max(6, Math.min(14, (g.x1 - g.x0 - 20) / Math.max(1, lanes))) : 10;

        // ---- A: client ↔ core, parallel runs in the left gutter ------------------------------
        const A = infos.filter((e) => e.type === "A");
        if (A.length && gutterL && coreR) {
          const laneSets: [number, number][][] = [];
          const byClient = new Map<string, Info[]>();
          A.forEach((e) => byClient.set(e.a, [...(byClient.get(e.a) ?? []), e]));
          const coreY = spread(A.length, coreR.t, coreR.b - coreR.t);
          const coreOrder = [...A].sort((x, y) => rects.get(x.a)!.cy - rects.get(y.a)!.cy || x.i - y.i);
          const coreAnchor = new Map(coreOrder.map((e, k) => [e.key, coreY[k]]));
          byClient.forEach((list, id) => {
            const cr = rects.get(id)!;
            const ys = spread(list.length, cr.t, cr.b - cr.t);
            list.forEach((e, k) => {
              const y1 = ys[k];
              const y2 = coreAnchor.get(e.key)!;
              if (Math.abs(y1 - y2) < 1.5) pts.set(e.key, [{ x: cr.r, y: y1 }, { x: coreR.l, y: y1 }]);
              else {
                const lane = takeLane(laneSets, y1, y2);
                const x = gutterL.x0 + 14 + lane * step(gutterL, laneSets.length);
                pts.set(e.key, [{ x: cr.r, y: y1 }, { x, y: y1 }, { x, y: y2 }, { x: coreR.l, y: y2 }]);
              }
            });
          });
        }

        // ---- B + C: arrivals on each satellite's left side ----------------------------------
        const B = infos.filter((e) => e.type === "B");
        const C = infos.filter((e) => e.type === "C").sort((x, y) => rects.get(x.b)!.cy - rects.get(y.b)!.cy || x.i - y.i);
        if ((B.length || C.length) && gutterR && coreR) {
          const sortedB = [...B].sort((x, y) => rects.get(x.b)!.cy - rects.get(y.b)!.cy || x.i - y.i);
          const coreYs = spread(sortedB.length, coreR.t, coreR.b - coreR.t);
          const coreAnchor = new Map(sortedB.map((e, k) => [e.key, coreYs[k]]));
          const arrive = new Map<string, number>();
          const bySat = new Map<string, Info[]>();
          [...C, ...sortedB].forEach((e) => bySat.set(e.b, [...(bySat.get(e.b) ?? []), e]));
          bySat.forEach((list, id) => {
            const sr = rects.get(id)!;
            const ys = spread(list.length, sr.t, sr.b - sr.t);
            list.forEach((e, k) => arrive.set(e.key, ys[k]));
          });

          // B: core → satellite, inner lanes, ordered so no run crosses another's lead-in.
          const bLane = orderLanes(sortedB.map((e) => ({ key: e.key, y1: coreAnchor.get(e.key)!, y2: arrive.get(e.key)! })));
          const lanesB = [...new Set(bLane.values())].length ? Math.max(...bLane.values()) + 1 : 0;
          sortedB.forEach((e) => {
            const y1 = coreAnchor.get(e.key)!;
            const y2 = arrive.get(e.key)!;
            const sr = rects.get(e.b)!;
            if (Math.abs(y1 - y2) < 1.5) pts.set(e.key, [{ x: coreR.r, y: y1 }, { x: sr.l, y: y1 }]);
            else {
              const x = gutterR.x0 + 14 + bLane.get(e.key)! * step(gutterR, lanesB + C.length);
              pts.set(e.key, [{ x: coreR.r, y: y1 }, { x, y: y1 }, { x, y: y2 }, { x: sr.l, y: y2 }]);
            }
          });

          // C: client → satellite, around the hub: services above the hub's centre line are
          // reached over the top, the rest underneath. In each group the edge to the outermost
          // satellite takes the outermost lane everywhere, which keeps the runs from crossing.
          const topEdge = Math.min(coreR.t, ...clients.map((c) => c.t));
          const bottomEdge = Math.max(coreR.b, ...clients.map((c) => c.b));
          const cStep = step(gutterR, lanesB + C.length);
          const over = C.filter((e) => rects.get(e.b)!.cy <= coreR.cy);
          const under = C.filter((e) => rects.get(e.b)!.cy > coreR.cy).reverse();
          const route = (e: Info, list: Info[], top: boolean) => {
            const k = list.indexOf(e);
            const cr = rects.get(e.a)!;
            const sr = rects.get(e.b)!;
            const same = list.filter((o) => o.a === e.a);
            const xs = spread(same.length, cr.l, cr.r - cr.l, 18);
            const sx = xs[same.indexOf(e)];
            const outer = list.length - 1 - k;
            const y = top ? topEdge - 24 - outer * 14 : bottomEdge + 24 + outer * 14;
            const x = gutterR.x0 + 14 + (lanesB + outer) * cStep;
            const ye = arrive.get(e.key)!;
            pts.set(e.key, [{ x: sx, y: top ? cr.t : cr.b }, { x: sx, y }, { x, y }, { x, y: ye }, { x: sr.l, y: ye }]);
          };
          over.forEach((e) => route(e, over, true));
          under.forEach((e) => route(e, under, false));
        }

        // ---- X: same column (not used by current diagrams) → vertical hand-off ---------------
        infos
          .filter((e) => e.type === "X")
          .forEach((e) => {
            const f = rects.get(e.edge.from)!;
            const t = rects.get(e.edge.to)!;
            const down = t.cy > f.cy;
            const x = (f.cx + t.cx) / 2;
            pts.set(e.key, [{ x, y: down ? f.b : f.t }, { x, y: down ? t.t : t.b }]);
          });

        // ---- write paths, then place numbered flow badges clear of everything ----------------
        const routes = new Map<string, Pt[]>();
        edges.forEach((edge) => {
          const key = edgeKey(edge);
          const info = infos.find((x) => x.key === key);
          const route = pts.get(key);
          if (!info || !route) return;
          const ordered = info.flip ? [...route].reverse() : route;
          routes.set(key, ordered);
          const d = roundedPath(ordered);
          pathRefs.current.get(key)?.setAttribute("d", d);
          glowRefs.current.get(key)?.setAttribute("d", d);
        });

        // Badge spots: the middle of a long straight run, away from every other connector,
        // every node and every other badge.
        const segDist = (p: Pt, a: Pt, b: Pt) => {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len2 = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
          return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
        };
        const placed: Pt[] = [];
        const rectList = [...rects.values()];
        edges.forEach((edge) => {
          const key = edgeKey(edge);
          const route = routes.get(key);
          const badge = badgeRefs.current.get(key);
          if (!route || !badge) return;
          const candidates: Pt[] = [];
          route
            .slice(1)
            .map((q, i) => ({ a: route[i], b: q, len: Math.hypot(q.x - route[i].x, q.y - route[i].y) }))
            .filter((seg) => seg.len >= 30)
            .sort((x, y) => y.len - x.len)
            .forEach((seg) =>
              [0.5, 0.35, 0.65].forEach((f) =>
                candidates.push({ x: seg.a.x + (seg.b.x - seg.a.x) * f, y: seg.a.y + (seg.b.y - seg.a.y) * f }),
              ),
            );
          if (!candidates.length) candidates.push(pointAt(route, 0.5));
          const score = (c: Pt) => {
            let nearest = Infinity;
            routes.forEach((other, k) => {
              if (k === key) return;
              other.slice(1).forEach((q, i) => (nearest = Math.min(nearest, segDist(c, other[i], q))));
            });
            placed.forEach((q) => (nearest = Math.min(nearest, Math.hypot(q.x - c.x, q.y - c.y) - 8)));
            const inNode = rectList.some((r) => c.x > r.l - 12 && c.x < r.r + 12 && c.y > r.t - 12 && c.y < r.b + 12);
            return inNode ? -1 : nearest;
          };
          const best = candidates.reduce((acc, c) => (score(c) > score(acc) ? c : acc), candidates[0]);
          placed.push(best);
          badge.setAttribute("transform", `translate(${best.x},${best.y})`);
        });
      };

      computeLayout();
      const ro = new ResizeObserver(computeLayout);
      ro.observe(container);

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const pathEls = Array.from(pathRefs.current.values());
        const glowEls = Array.from(glowRefs.current.values());
        const glowLength = new Map<SVGPathElement, number>();

        const dashes = new Map(pathEls.map((p) => [p, p.getAttribute("stroke-dasharray")]));
        pathEls.forEach((p) => {
          const len = p.getTotalLength();
          gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
        });

        // A short bright segment (16% of the line) sits off the start of each path, then
        // travels the full length, then repeats every 1.5 s so data keeps visibly flowing.
        glowEls.forEach((g) => {
          const len = g.getTotalLength();
          glowLength.set(g, len);
          gsap.set(g, {
            opacity: 1,
            strokeDasharray: `${len * 0.16} ${len}`,
            strokeDashoffset: len,
          });
        });

        gsap
          .timeline({
            scrollTrigger: { trigger: container, start: "top 85%", once: true },
          })
          .to("[data-arch-node]", {
            opacity: 1,
            y: 0,
            duration: 0.5,
            ease: MOTION.ease,
            stagger: 0.07,
          })
          .to(
            pathEls,
            {
              strokeDashoffset: 0,
              duration: 0.6,
              ease: "power2.out",
              stagger: 0.08,
              // Dashed (async/auth) edges go back to their dash pattern once drawn in.
              onComplete: function (this: gsap.core.Tween) {
                (this.targets() as SVGPathElement[]).forEach((t) => {
                  const d = dashes.get(t);
                  t.style.strokeDasharray = d ?? "none";
                  t.style.strokeDashoffset = "0";
                });
              },
            },
            "-=0.25",
          )
          .to(
            "[data-arch-label], [data-arch-badge]",
            { opacity: 1, duration: 0.35, ease: MOTION.ease, stagger: 0.04 },
            "-=0.3",
          )
          .add(() => {
            // One pulse per connector every 1.5 s (0.9 s travel + 0.6 s rest), staggered so
            // the flow reads as traffic moving through the system rather than one flash.
            gsap.fromTo(
              glowEls,
              { opacity: 1, strokeDashoffset: (_i: number, t: SVGPathElement) => glowLength.get(t) ?? 0 },
              {
                strokeDashoffset: (_i: number, t: SVGPathElement) => -(glowLength.get(t) ?? 0) * 1.1,
                duration: 0.9,
                ease: "power1.inOut",
                stagger: 0.12,
                repeat: -1,
                repeatDelay: 0.6,
              },
            );
          });
      });

      return () => {
        ro.disconnect();
        mm.revert();
      };
    },
    { scope: panelRef, dependencies: [core, nodes, edges] },
  );

  const renderNode = (node: ArchNode | undefined) => {
    if (!node) return null;
    const emphasized = node.id === core;
    const boundary = node.layer === "external" || node.layer === "auth";
    const Icon = LAYER_ICON[node.layer];

    return (
      <div
        key={node.id}
        ref={(el) => {
          if (el) nodeRefs.current.set(node.id, el);
        }}
        data-arch-node
        className={`relative flex items-start gap-3 border-2 bg-ink p-3.5 ${
          emphasized
            ? "panel-tint border-accent"
            : boundary
              ? "border-highlight"
              : "border-steel"
        }`}
      >
        <Icon
          aria-hidden
          size={18}
          className={`mt-0.5 shrink-0 ${emphasized ? "text-accent" : boundary ? "text-highlight" : "text-silver"}`}
        />
        <div className="min-w-0 break-words">
          <p className="text-[0.65rem] font-bold tracking-widest text-silver uppercase">
            {node.tag ?? LAYER_LABEL[node.layer]}
          </p>
          <p className="font-bold text-bone">{node.label}</p>
          {node.detail && <p className="mt-0.5 text-xs text-silver">{node.detail}</p>}
        </div>
      </div>
    );
  };

  return (
    <div ref={panelRef} className="border-2 border-steel bg-charcoal p-5 md:p-8">
      <div className="mb-6 flex items-center justify-between text-silver">
        <span className="flex items-center gap-2">
          <span aria-hidden className="hatch h-2.5 w-7" />
          <span className="text-[0.65rem] font-bold tracking-widest uppercase">
            System architecture
          </span>
        </span>
        <span aria-hidden className="reg-mark" />
      </div>

      {/* Desktop: hub-and-spoke diagram, connectors measured from the rendered node boxes. */}
      <div ref={containerRef} className="relative hidden lg:block" style={{ paddingTop: padTop, paddingBottom: padBottom }}>
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <marker
              id={`arch-arrow-sync-${uid}`}
              markerWidth="8"
              markerHeight="8"
              refX="8"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" style={{ fill: "var(--color-silver)" }} />
            </marker>
            <marker
              id={`arch-arrow-async-${uid}`}
              markerWidth="8"
              markerHeight="8"
              refX="8"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" style={{ fill: "var(--color-silver)" }} />
            </marker>
            <marker
              id={`arch-arrow-auth-${uid}`}
              markerWidth="8"
              markerHeight="8"
              refX="8"
              refY="4"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" style={{ fill: "var(--highlight)" }} />
            </marker>
          </defs>
          {edges.map((edge) => {
            const bright =
              edge.kind === "auth" || edge.kind === "async"
                ? "var(--highlight)"
                : "var(--accent)";
            return (
              <Fragment key={edgeKey(edge)}>
                <path
                  ref={(el) => {
                    if (el) pathRefs.current.set(edgeKey(edge), el);
                  }}
                  data-arch-edge
                  fill="none"
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  style={{
                    stroke:
                      edge.kind === "auth" ? "var(--highlight)" : "var(--color-silver)",
                    opacity: 0.7,
                  }}
                  strokeDasharray={
                    edge.kind === "async" || edge.kind === "auth" ? "6 5" : undefined
                  }
                  markerEnd={`url(#arch-arrow-${edge.kind ?? "sync"}-${uid})`}
                />
                {/* One-shot light trail: travels once as the line above draws in, then fades. */}
                <path
                  ref={(el) => {
                    if (el) glowRefs.current.set(edgeKey(edge), el);
                  }}
                  data-arch-glow
                  fill="none"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  opacity={0}
                  style={{ stroke: bright, filter: `drop-shadow(0 0 3px ${bright})` }}
                />
              </Fragment>
            );
          })}
          {labelled.map((edge, i) => (
            <g
              key={`badge-${edgeKey(edge)}`}
              ref={(el) => {
                if (el) badgeRefs.current.set(edgeKey(edge), el);
              }}
              data-arch-badge
            >
              <circle r={9} style={{ fill: "var(--color-ink)", stroke: "var(--color-silver)" }} strokeWidth={1.25} />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={10}
                fontWeight={700}
                style={{ fill: "var(--color-bone)" }}
              >
                {i + 1}
              </text>
            </g>
          ))}
        </svg>

        <div className="relative grid grid-cols-[minmax(9rem,1fr)_minmax(10rem,13rem)_minmax(9rem,1fr)] items-center gap-x-[6rem]">
          <div className="flex flex-col gap-5">{clientNodes.map(renderNode)}</div>
          <div className="flex flex-col items-stretch">{renderNode(coreNode)}</div>
          <div className="flex flex-col gap-4">{satelliteNodes.map(renderNode)}</div>
        </div>
      </div>

      {/* Tablet / mobile: a stacked flow, so connections never overlap text. */}
      <ol className="flex flex-col gap-3 lg:hidden">
        {stackedNodes.map((node, i) => (
          <li key={node.id}>
            <div
              className={`border-2 bg-ink p-3.5 ${node.id === core ? "panel-tint border-accent" : node.layer === "external" || node.layer === "auth" ? "border-highlight" : "border-steel"}`}
            >
              <p className="text-[0.65rem] font-bold tracking-widest text-silver uppercase">
                {node.tag ?? LAYER_LABEL[node.layer]}
              </p>
              <p className="font-bold text-bone">{node.label}</p>
              {node.detail && <p className="mt-0.5 text-xs text-silver">{node.detail}</p>}
            </div>
            {i < stackedNodes.length - 1 && (
              <div aria-hidden className="flex justify-center py-1 text-interactive">
                <ChevronDown size={16} />
              </div>
            )}
          </li>
        ))}
      </ol>

      {labelled.length > 0 && (
        <ol className="mt-6 flex flex-col gap-1.5 border-t border-steel pt-4">
          {labelled.map((edge, i) => (
            <li
              key={edgeKey(edge)}
              data-arch-label
              className="flex items-baseline gap-2.5 text-xs leading-relaxed text-silver"
            >
              <span
                aria-hidden
                className="inline-flex h-[18px] w-[18px] shrink-0 translate-y-[3px] items-center justify-center rounded-full border border-silver text-[0.6rem] font-bold text-bone"
              >
                {i + 1}
              </span>
              <span>
                <span className="font-bold text-bone">
                  {nodes.find((n) => n.id === edge.from)?.label} →{" "}
                  {nodes.find((n) => n.id === edge.to)?.label}
                </span>{" "}
                — {edge.label}
              </span>
            </li>
          ))}
        </ol>
      )}

      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.65rem] font-bold tracking-widest text-silver uppercase">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-px w-4 bg-steel" /> Sync
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-px w-4 border-t border-dashed border-steel" />{" "}
          Async
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-px w-4 border-t border-dashed border-highlight"
          />{" "}
          Auth
        </li>
      </ul>
    </div>
  );
}
