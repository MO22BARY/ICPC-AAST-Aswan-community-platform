// src/components/providers.tsx
"use client";

import { SessionProvider } from "next-auth/react";
import { WorkspaceProvider } from "@/context/WorkspaceContext";
import { CFThemeProvider } from "@/context/CodeforcesThemeContext";
import { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <CFThemeProvider>
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </CFThemeProvider>
    </SessionProvider>
  );
}
