// src/context/CodeforcesThemeContext.tsx
"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const THEMES = ["winter", "arctic", "dark", "classic"] as const;
export type CFTheme = (typeof THEMES)[number];

export function isWinterTheme(theme: CFTheme): boolean {
  return theme === "winter" || theme === "arctic";
}

/** The `T` key goes between the light and the dark look of the same family. */
const OTHER_LIGHT: Record<CFTheme, CFTheme> = {
  winter: "arctic",
  arctic: "winter",
  dark: "classic",
  classic: "dark",
};

/** Where a letter is typed or picks an option, `T` is a letter. */
const TYPING =
  "input, textarea, select, [contenteditable=true], [role=combobox], [role=listbox], [role=menu], [role=dialog]";

interface CFThemeContextType {
  theme: CFTheme;
  setTheme: (theme: CFTheme) => void;
  snowEnabled: boolean;
  toggleSnow: () => void;
}

const CFThemeContext = createContext<CFThemeContextType>({
  theme: "winter",
  setTheme: () => {},
  snowEnabled: true,
  toggleSnow: () => {},
});

// A browser that blocks storage still changes theme; it only forgets it on the next visit.
function readChoice(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function keepChoice(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

/** The theme lives on <html>: dialogs and lists open directly under <body>. */
function paint(theme: CFTheme) {
  const root = document.documentElement.classList;
  for (const name of THEMES) root.toggle(`cf-theme-${name}`, name === theme);
  const dark = theme === "dark" || theme === "arctic";
  root.toggle("dark", dark);
  root.toggle("light", !dark);
}

export function CFThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<CFTheme>("winter");
  // Off until the page knows the choice, so it never snows on somebody who turned it off.
  const [snowEnabled, setSnowEnabled] = useState(false);
  const current = useRef<CFTheme>("winter");

  const show = useCallback((next: CFTheme) => {
    current.current = next;
    setThemeState(next);
    paint(next);
  }, []);

  const setTheme = useCallback(
    (next: CFTheme) => {
      show(next);
      keepChoice("cf-theme", next);
    },
    [show]
  );

  useEffect(() => {
    const saved = readChoice("cf-theme");
    show(THEMES.find((name) => name === saved) ?? "winter");
    setSnowEnabled(readChoice("cf-snow") !== "false");
  }, [show]);

  const toggleSnow = () => {
    setSnowEnabled(!snowEnabled);
    keepChoice("cf-snow", String(!snowEnabled));
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Autofill sends key events that carry no key at all.
      if (event.key?.toLowerCase() !== "t") return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest(TYPING)) return;
      setTheme(OTHER_LIGHT[current.current]);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setTheme]);

  return (
    <CFThemeContext.Provider value={{ theme, setTheme, snowEnabled, toggleSnow }}>
      <div className="min-h-screen">{children}</div>
    </CFThemeContext.Provider>
  );
}

export function useCFTheme() {
  return useContext(CFThemeContext);
}
