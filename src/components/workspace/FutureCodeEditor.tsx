// src/components/workspace/FutureCodeEditor.tsx
"use client";

import { useCodeEditor } from "@/context/WorkspaceContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Code2 } from "lucide-react";

/**
 * Placeholder slot for the future internal C++ problem generator / evaluator.
 *
 * This component is intentionally inert: it reads `editor.status` from
 * WorkspaceContext (currently always "not_initialized") and renders a
 * "coming soon" state. When the internal evaluator ships, replace the body
 * of this component with the real Monaco/CodeMirror editor + run/submit UI —
 * no changes needed in WorkspaceContext, TaskModeToggle, or any dashboard page.
 */
export function FutureCodeEditor() {
  const { editor } = useCodeEditor();

  if (editor.status === "not_initialized") {
    return (
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-muted-foreground">
            <Code2 className="h-4 w-4" />
            Internal Code Evaluator
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Coming soon — solve custom-generated C++ problems and get instant judged feedback,
            right inside your workspace.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Future states ("loading" | "ready" | "error") will render the real editor here.
  return null;
}
