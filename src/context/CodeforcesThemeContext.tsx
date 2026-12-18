// src/context/CodeforcesThemeContext.tsx
"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

type CFTheme = "classic" | "dark" | "winter";

const NEXT_THEME: Record<CFTheme, CFTheme> = {
  classic: "dark",
  dark: "winter",
  winter: "classic",
};

interface CFThemeContextType {
  theme: CFTheme;
  toggleTheme: () => void;
  setTheme: (theme: CFTheme) => void;
}

const CFThemeContext = createContext<CFThemeContextType>({
  theme: "dark",
  toggleTheme: () => {},
  setTheme: () => {},
});

export function CFThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<CFTheme>("winter");

  const applyThemeToDOM = (themeToApply: CFTheme) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;

    // Theme tokens must live on <html>: Radix portals (Dialog, Select, Toaster)
    // mount directly under <body>, so a wrapper div would leave them unstyled.
    root.classList.toggle("cf-theme-dark", themeToApply === "dark");
    root.classList.toggle("cf-theme-classic", themeToApply === "classic");
    root.classList.toggle("cf-theme-winter", themeToApply === "winter");

    if (themeToApply === "dark") {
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
      saved === "classic" || saved === "dark" || saved === "winter" ? saved : "winter";
    setThemeState(initial);
    applyThemeToDOM(initial);
  }, []);

  const setTheme = (newTheme: CFTheme) => {
    setThemeState(newTheme);
    localStorage.setItem("cf-theme", newTheme);
    applyThemeToDOM(newTheme);
  };

  const toggleTheme = () => setTheme(NEXT_THEME[theme]);

  return (
    <CFThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      <div className="min-h-screen">{children}</div>
    </CFThemeContext.Provider>
  );
}

export function useCFTheme() {
  return useContext(CFThemeContext);
}
