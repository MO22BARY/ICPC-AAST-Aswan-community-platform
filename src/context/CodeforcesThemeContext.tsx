// src/context/CodeforcesThemeContext.tsx
"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type CFTheme = "classic" | "dark" | "winter" | "arctic";

export function isWinterTheme(theme: CFTheme): boolean {
  return theme === "winter" || theme === "arctic";
}

const NEXT_THEME: Record<CFTheme, CFTheme> = {
  winter: "arctic",
  arctic: "dark",
  dark: "classic",
  classic: "winter",
};

const DARK_THEMES: ReadonlySet<CFTheme> = new Set(["dark", "arctic"]);

interface CFThemeContextType {
  theme: CFTheme;
  toggleTheme: () => void;
  setTheme: (theme: CFTheme) => void;
  snowEnabled: boolean;
  toggleSnow: () => void;
}

const CFThemeContext = createContext<CFThemeContextType>({
  theme: "winter",
  toggleTheme: () => {},
  setTheme: () => {},
  snowEnabled: true,
  toggleSnow: () => {},
});

export function CFThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<CFTheme>("winter");
  const [snowEnabled, setSnowEnabled] = useState<boolean>(true);

  const applyThemeToDOM = (themeToApply: CFTheme) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;

    // Theme tokens must live on <html>: Radix portals (Dialog, Select, Toaster)
    // mount directly under <body>, so a wrapper div would leave them unstyled.
    root.classList.toggle("cf-theme-dark", themeToApply === "dark");
    root.classList.toggle("cf-theme-classic", themeToApply === "classic");
    root.classList.toggle("cf-theme-winter", themeToApply === "winter");
    root.classList.toggle("cf-theme-arctic", themeToApply === "arctic");

    if (DARK_THEMES.has(themeToApply)) {
      root.classList.add("dark");
      root.classList.remove("light");
    } else {
      root.classList.remove("dark");
      root.classList.add("light");
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem("cf-theme") as CFTheme | null;
    const initial =
      saved === "classic" || saved === "dark" || saved === "winter" || saved === "arctic"
        ? saved
        : "winter";
    setThemeState(initial);
    applyThemeToDOM(initial);

    const savedSnow = localStorage.getItem("cf-snow");
    if (savedSnow === "false") setSnowEnabled(false);
  }, []);

  const setTheme = (newTheme: CFTheme) => {
    setThemeState(newTheme);
    localStorage.setItem("cf-theme", newTheme);
    applyThemeToDOM(newTheme);
  };

  const toggleTheme = () => setTheme(NEXT_THEME[theme]);

  const toggleSnow = () => {
    setSnowEnabled((prev) => {
      const next = !prev;
      localStorage.setItem("cf-snow", String(next));
      return next;
    });
  };

  // Keyboard shortcut `T`: quickly flip Winter Camp <-> Arctic Night (or Classic <-> Dark)
  // while ignoring typing inside inputs, textareas, selects, or contentEditable fields.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "t" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      setThemeState((current) => {
        const next: CFTheme =
          current === "winter"
            ? "arctic"
            : current === "arctic"
              ? "winter"
              : current === "dark"
                ? "classic"
                : "dark";
        localStorage.setItem("cf-theme", next);
        applyThemeToDOM(next);
        return next;
      });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <CFThemeContext.Provider value={{ theme, toggleTheme, setTheme, snowEnabled, toggleSnow }}>
      <div className="min-h-screen">{children}</div>
    </CFThemeContext.Provider>
  );
}

export function useCFTheme() {
  return useContext(CFThemeContext);
}
