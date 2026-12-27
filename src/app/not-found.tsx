// src/app/not-found.tsx
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CfPage } from "@/components/layout/cf-page";
import { Roundbox } from "@/components/layout/roundbox";
import { pageTitle } from "@/config/community";

export const metadata = { title: pageTitle("Page not found") };

export default function NotFound() {
  return (
    <CfPage>
      <div className="flex items-center justify-center py-12">
        <div className="w-full max-w-xl">
          <Roundbox isPage title="404: Page not found" aside="Error" bodyClassName="space-y-4 p-6 sm:p-6 text-center">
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
    </CfPage>
  );
}
