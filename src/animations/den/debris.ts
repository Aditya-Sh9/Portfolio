/**
 * Breaks the visible page into pieces and drops them, then can put it back the same way.
 *
 * The page itself is never touched beyond being hidden: every letter, box and picture on screen is
 * copied to a fixed layer at the exact place it stands. The falls are Web Animations on transforms,
 * so they run on the compositor and stay smooth while the Den loads on the main thread.
 */

const MAX_PIECES = 520;

export type Debris = {
  /** Drops everything, starting nearest to the point given. Resolves when the screen is empty. */
  fall(from: { x: number; y: number }): Promise<void>;
  /** The same pieces, back up into place. */
  rise(): Promise<void>;
  remove(): void;
};

type Piece = { node: HTMLElement; x: number; y: number };

export function createDebris(host: HTMLElement): Debris {
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:absolute;inset:0;overflow:hidden;perspective:900px;pointer-events:none;contain:strict";
  const pieces: Piece[] = [];
  const width = window.innerWidth;
  const height = window.innerHeight;

  const put = (node: HTMLElement, box: DOMRect) => {
    if (pieces.length >= MAX_PIECES) return;
    node.style.position = "absolute";
    node.style.left = `${box.left}px`;
    node.style.top = `${box.top}px`;
    node.style.margin = "0";
    node.style.willChange = "transform";
    pieces.push({ node, x: box.left + box.width / 2, y: box.top + box.height / 2 });
  };
  const visible = (box: DOMRect) => box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < height && box.right > 0 && box.left < width;

  for (const root of document.querySelectorAll<HTMLElement>("header, #main")) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const element = node instanceof Element ? node : node.parentElement;
        if (!element) return NodeFilter.FILTER_REJECT;
        if (node instanceof Element) {
          const style = getComputedStyle(node);
          if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node instanceof Text) breakText(node);
      else if (node instanceof SVGSVGElement || node instanceof HTMLImageElement) copyPicture(node);
      else if (node instanceof HTMLElement) copyBox(node);
    }
  }

  function breakText(text: Text) {
    const parent = text.parentElement;
    if (!parent || !text.data.trim() || parent.closest(".sr-only")) return;
    const style = getComputedStyle(parent);
    const size = parseFloat(style.fontSize);
    // Big lettering comes apart letter by letter, running text word by word.
    const pattern = size > 40 ? /\S/g : /\S+/g;
    const range = document.createRange();
    for (const match of text.data.matchAll(pattern)) {
      range.setStart(text, match.index);
      range.setEnd(text, match.index + match[0].length);
      const box = range.getBoundingClientRect();
      if (!visible(box)) continue;
      const span = document.createElement("span");
      span.textContent = match[0];
      span.style.font = style.font;
      span.style.letterSpacing = style.letterSpacing;
      span.style.textTransform = style.textTransform;
      span.style.textShadow = style.textShadow;
      span.style.color = style.color;
      span.style.whiteSpace = "pre";
      span.style.lineHeight = `${box.height}px`;
      put(span, box);
    }
  }
  function copyPicture(source: SVGSVGElement | HTMLImageElement) {
    const box = source.getBoundingClientRect();
    if (!visible(box) || box.width > width * 0.7) return;
    const holder = document.createElement("div");
    const copy = source.cloneNode(true) as SVGSVGElement | HTMLImageElement;
    copy.removeAttribute("id");
    copy.style.cssText = "width:100%;height:100%;position:static;transform:none;margin:0";
    holder.style.width = `${box.width}px`;
    holder.style.height = `${box.height}px`;
    holder.style.color = getComputedStyle(source).color;
    holder.append(copy);
    put(holder, box);
  }
  function copyBox(source: HTMLElement) {
    const style = getComputedStyle(source);
    const filled = style.backgroundColor !== "rgba(0, 0, 0, 0)" && style.backgroundColor !== "transparent";
    const edged = [style.borderTopWidth, style.borderBottomWidth, style.borderLeftWidth].some((w) => parseFloat(w) > 0);
    if (!filled && !edged) return;
    const box = source.getBoundingClientRect();
    // A section's own background is the wall behind everything, not a piece of it.
    if (!visible(box) || (box.width > width * 0.9 && box.height > height * 0.5)) return;
    const copy = document.createElement("div");
    copy.style.cssText = `box-sizing:border-box;width:${box.width}px;height:${box.height}px;background-color:${style.backgroundColor};box-shadow:${style.boxShadow};border-radius:${style.borderRadius}`;
    for (const side of ["Top", "Right", "Bottom", "Left"] as const) copy.style[`border${side}`] = `${style[`border${side}Width`]} ${style[`border${side}Style`]} ${style[`border${side}Color`]}`;
    put(copy, box);
  }

  layer.append(...pieces.map((piece) => piece.node));
  host.append(layer);

  const farthest = Math.hypot(width, height);
  const falls = pieces.map((piece, i) => {
    const random = (n: number) => {
      const v = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    const turn = (n: number, most: number) => (random(n) - 0.5) * most;
    return {
      piece,
      shake: `translate3d(${turn(1, 7)}px, ${turn(2, 5)}px, 0) rotate(${turn(3, 5)}deg)`,
      gone: `translate3d(${turn(4, width * 0.35)}px, ${height * 1.15 - piece.y + height * 0.25}px, ${turn(5, 620)}px) rotateX(${turn(6, 900)}deg) rotateY(${turn(7, 620)}deg) rotateZ(${turn(8, 420)}deg)`,
      time: 760 + random(9) * 420,
      late: random(10) * 170,
    };
  });
  const finish = (animations: Animation[]) => Promise.allSettled(animations.map((a) => a.finished)).then(() => {});

  return {
    fall(from) {
      return finish(
        falls.map(({ piece, shake, gone, time, late }) => {
          const wait = (Math.hypot(piece.x - from.x, piece.y - from.y) / farthest) * 620 + late;
          const total = wait + 260 + time;
          const hang = wait / total;
          const loose = (wait + 260) / total;
          return piece.node.animate(
            [
              { transform: "none", offset: 0 },
              { transform: "none", offset: hang },
              { transform: shake, offset: hang + (loose - hang) * 0.35 },
              { transform: "none", offset: hang + (loose - hang) * 0.65 },
              { transform: shake, offset: loose, easing: "cubic-bezier(0.55, 0, 0.95, 0.55)" },
              { transform: gone, offset: 1 },
            ],
            { duration: total, fill: "forwards" },
          );
        }),
      );
    },
    rise() {
      return finish(
        falls.map(({ piece, gone, time, late }) =>
          piece.node.animate(
            [{ transform: gone }, { transform: "none" }],
            { duration: time + 250, delay: (piece.y / height) * 260 + late, easing: "cubic-bezier(0.16, 0.84, 0.3, 1)", fill: "both" },
          ),
        ),
      );
    },
    remove: () => layer.remove(),
  };
}
