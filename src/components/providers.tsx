// src/components/providers.tsx
"use client";

import { SessionProvider } from "next-auth/react";
import { WorkspaceProvider } from "@/context/WorkspaceContext";
import { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <WorkspaceProvider>{children}</WorkspaceProvider>
    </SessionProvider>
  );
}
