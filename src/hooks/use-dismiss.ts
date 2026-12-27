// src/hooks/use-dismiss.ts
"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Closes an open panel on Escape or on a press outside `area`. A see-through layer behind
 * the panel cannot do it: in the two winter themes the header's frosted glass holds every
 * `fixed` child, so such a layer covers the header and not the page.
 *
 * Whoever was inside the panel with the keyboard goes back to the button that opened it.
 */
export function useDismiss(area: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;

  useEffect(() => {
    if (!open) return;
    const onPress = (event: PointerEvent) => {
      if (!area.current?.contains(event.target as Node)) latest.current();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") latest.current();
    };
    document.addEventListener("pointerdown", onPress);
    document.addEventListener("keydown", onKeyDown);
    const node = area.current;
    return () => {
      document.removeEventListener("pointerdown", onPress);
      document.removeEventListener("keydown", onKeyDown);
      if (document.activeElement === document.body) {
        node?.querySelector<HTMLElement>("[aria-expanded]")?.focus({ preventScroll: true });
      }
    };
  }, [area, open]);
}
