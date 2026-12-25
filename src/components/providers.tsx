// src/components/providers.tsx
"use client";

import { SessionProvider } from "next-auth/react";
import { WorkspaceProvider } from "@/context/WorkspaceContext";
import { CFThemeProvider } from "@/context/CodeforcesThemeContext";
import { WinterSnowfall } from "@/components/codeforces/WinterSnowfall";
import { ConfirmDialogHost } from "@/components/feedback/confirm-dialog";
import { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <CFThemeProvider>
        <WinterSnowfall />
        <WorkspaceProvider>{children}</WorkspaceProvider>
        <ConfirmDialogHost />
      </CFThemeProvider>
    </SessionProvider>
  );
}
