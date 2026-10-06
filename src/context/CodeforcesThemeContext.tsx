// src/context/CodeforcesThemeContext.tsx
"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

type CFTheme = "classic" | "dark";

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
  const [theme, setThemeState] = useState<CFTheme>("dark");

  const applyThemeToDOM = (themeToApply: CFTheme, withTransition = true) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;

    if (withTransition) {
      root.classList.add("theme-transitioning");
      setTimeout(() => {
        root.classList.remove("theme-transitioning");
      }, 400);
    }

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
    const initial = saved === "classic" || saved === "dark" ? saved : "dark";
    setThemeState(initial);
    // Apply without jarring transition on initial load
    applyThemeToDOM(initial, false);
  }, []);

  const setTheme = (newTheme: CFTheme) => {
    setThemeState(newTheme);
    localStorage.setItem("cf-theme", newTheme);
    applyThemeToDOM(newTheme, true);
  };

  const toggleTheme = () => {
    const nextTheme = theme === "classic" ? "dark" : "classic";
    setTheme(nextTheme);
  };

  return (
    <CFThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      <div
        className={`min-h-screen transition-colors duration-300 ease-in-out ${
          theme === "classic" ? "cf-theme-classic light" : "cf-theme-dark dark"
        }`}
      >
        {children}
      </div>
    </CFThemeContext.Provider>
  );
}

export function useCFTheme() {
  return useContext(CFThemeContext);
}
