// src/components/layout/mobile-panels.tsx
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

/**
 * Codeforces gives a phone one thin bar: the tab row hides behind the three
 * dashes at the left and the whole sidebar behind the three dots at the right.
 * Both live in the header, so the state has to be shared between the navbar and
 * whatever page owns a sidebar — that is all this context carries.
 */
export type MobilePanel = "tabs" | "sidebar" | null;

interface MobilePanelsValue {
  open: MobilePanel;
  /** Only the feed has a sidebar, so only the feed shows the three dots. */
  hasSidebar: boolean;
  toggle: (panel: Exclude<MobilePanel, null>) => void;
  close: () => void;
}

const MobilePanelsContext = createContext<MobilePanelsValue>({
  open: null,
  hasSidebar: false,
  toggle: () => {},
  close: () => {},
});

export function MobilePanelsProvider({
  hasSidebar,
  children,
}: {
  hasSidebar: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState<MobilePanel>(null);
  const pathname = usePathname();

  // A tab that goes to another route changes the path; the panel must not stay
  // open over the page it just left.
  useEffect(() => setOpen(null), [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggle = useCallback(
    (panel: Exclude<MobilePanel, null>) => setOpen((current) => (current === panel ? null : panel)),
    []
  );
  const close = useCallback(() => setOpen(null), []);

  const value = useMemo(
    () => ({ open, hasSidebar, toggle, close }),
    [open, hasSidebar, toggle, close]
  );

  return <MobilePanelsContext.Provider value={value}>{children}</MobilePanelsContext.Provider>;
}

export function useMobilePanels(): MobilePanelsValue {
  return useContext(MobilePanelsContext);
}
