"use client";

import {
  useRef,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type PointerEvent,
} from "react";

type SpotlightCardProps = Omit<
  ComponentPropsWithoutRef<"div">,
  "onPointerMove" | "onClick"
> & {
  as?: "div" | "article";
  /**
   * Makes the whole card a click target for one link inside it, marked `data-card-link`.
   * The glow reads as "this card is clickable", so a card that has a primary link should honour
   * that. The link stays the one real, focusable link (keyboard and screen readers use it as
   * is); clicks on other links or controls, and clicks that end a text selection, are left alone.
   */
  linked?: boolean;
};

function followCardLink(event: MouseEvent<HTMLElement>) {
  if (event.button !== 0) return;
  const target = event.target as HTMLElement;
  if (target.closest("a, button, summary, input, textarea, select, label")) return;
  if (window.getSelection()?.toString()) return;
  const link = event.currentTarget.querySelector<HTMLAnchorElement>("[data-card-link]");
  if (!link) return;
  // Modifier clicks keep their meaning (new tab / window) on the real link.
  if (event.metaKey || event.ctrlKey || event.shiftKey) {
    window.open(link.href, "_blank", "noopener");
    return;
  }
  link.click();
}

/**
 * A card that catches a soft light under the pointer: a faint wash across the face and a
 * brighter rim on the border. Colour comes from the surrounding theme, never from props, so
 * put `data-accent` / `data-highlight` on the card (the accent lights the wash and rim, the
 * highlight is the small hot core on the rim). The glow layers are styled in `globals.css`
 * ("Spotlight card"); this component only feeds them the pointer position, relative to the
 * card, through `--sx` / `--sy`.
 *
 * Adapted from a pasted spotlight-card. Kept: the pointer-following glow and the lit border.
 * Dropped: per-card injected <style>, the document-wide listener, `background-attachment:
 * fixed` (breaks under transforms), `touch-action: none` (it would block scrolling on phones),
 * hard-coded hues, blur and rounding. Fine pointers only; touch never shows the glow.
 */
export default function SpotlightCard({
  as: Tag = "div",
  className = "",
  linked = false,
  children,
  ...rest
}: SpotlightCardProps) {
  const frame = useRef(0);

  function follow(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === "touch") return;
    const card = event.currentTarget;
    const { clientX, clientY } = event;

    // One write per frame, from the latest event.
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const box = card.getBoundingClientRect();
      card.style.setProperty("--sx", `${clientX - box.left}px`);
      card.style.setProperty("--sy", `${clientY - box.top}px`);
      // -1 to 1 from the middle of the card, for anything inside that tilts (DepthShot).
      card.style.setProperty("--tx", `${((clientX - box.left) / box.width) * 2 - 1}`);
      card.style.setProperty("--ty", `${((clientY - box.top) / box.height) * 2 - 1}`);
    });
  }

  return (
    <Tag
      {...rest}
      onPointerMove={follow}
      onClick={linked ? followCardLink : undefined}
      className={`spotlight relative isolate ${linked ? "group/card cursor-pointer" : ""} ${className}`}
    >
      {children}
      <span aria-hidden className="spotlight-layer spotlight-wash" />
      <span aria-hidden className="spotlight-layer spotlight-rim" />
    </Tag>
  );
}
