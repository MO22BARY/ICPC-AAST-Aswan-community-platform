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

  useEffect(() => {
    const saved = localStorage.getItem("cf-theme") as CFTheme | null;
    if (saved === "classic" || saved === "dark") {
      setThemeState(saved);
    }
  }, []);

  const setTheme = (newTheme: CFTheme) => {
    setThemeState(newTheme);
    localStorage.setItem("cf-theme", newTheme);
  };

  const toggleTheme = () => {
    const nextTheme = theme === "classic" ? "dark" : "classic";
    setTheme(nextTheme);
  };

  return (
    <CFThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      <div className={theme === "classic" ? "cf-theme-classic" : "cf-theme-dark"}>
        {children}
      </div>
    </CFThemeContext.Provider>
  );
}

export function useCFTheme() {
  return useContext(CFThemeContext);
}
