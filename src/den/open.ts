/** The one signal between the page and the Den, so the page never imports any of it. */
const OPEN = "den:open";

/** `from`: where on the screen the page starts to give way. */
export type DenOpening = { x: number; y: number };

export const openDen = (from: DenOpening) => window.dispatchEvent(new CustomEvent<DenOpening>(OPEN, { detail: from }));

export function onOpenDen(open: (from: DenOpening) => void) {
  const listener = (event: Event) => open((event as CustomEvent<DenOpening>).detail);
  window.addEventListener(OPEN, listener);
  return () => window.removeEventListener(OPEN, listener);
}

export const DEN_HASH = "#den";
