// src/app/not-found.tsx
"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CfAuthShell } from "@/components/layout/cf-auth-shell";
import { Roundbox } from "@/components/layout/roundbox";

export default function NotFound() {
  return (
    <CfAuthShell>
      <div className="flex h-full items-center justify-center">
        <div className="w-full max-w-xl">
          <Roundbox title="404: Page not found" aside="Error" bodyClassName="space-y-4 p-6 sm:p-6 text-center">
            <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              The page you are looking for does not exist or has been moved. Head back to the
              community home to continue training.
            </p>
            <Button asChild variant="primaryBlue" size="sm" className="px-4">
              <Link href="/">Return Home</Link>
            </Button>
          </Roundbox>
        </div>
      </div>
    </CfAuthShell>
  );
}
