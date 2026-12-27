// src/app/error.tsx
"use client";

import { startTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CfPage } from "@/components/layout/cf-page";
import { Roundbox } from "@/components/layout/roundbox";

export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();

  // The page is built on the server, so trying again means asking the server again.
  const tryAgain = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  useEffect(() => {
    console.error("[page]", error);
  }, [error]);

  return (
    <CfPage>
      <div className="flex items-center justify-center py-12">
        <div className="w-full max-w-xl">
          <Roundbox isPage title="This page could not be loaded" bodyClassName="space-y-4 p-6 sm:p-6 text-center">
            <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">
              Something went wrong on our side. It is usually gone in a moment.
            </p>
            <Button type="button" variant="primaryBlue" size="sm" className="px-4" onClick={tryAgain}>
              Try again
            </Button>
          </Roundbox>
        </div>
      </div>
    </CfPage>
  );
}
