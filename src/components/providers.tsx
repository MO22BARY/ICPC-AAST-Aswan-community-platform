// src/components/providers.tsx
"use client";

import { SessionProvider } from "next-auth/react";
import { WorkspaceProvider } from "@/context/WorkspaceContext";
import { CFThemeProvider } from "@/context/CodeforcesThemeContext";
import { ReactNode, useEffect } from "react";
import { testConnection } from "@/lib/firebase";

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    testConnection();
  }, []);

  return (
    <SessionProvider>
      <CFThemeProvider>
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </CFThemeProvider>
    </SessionProvider>
  );
}
