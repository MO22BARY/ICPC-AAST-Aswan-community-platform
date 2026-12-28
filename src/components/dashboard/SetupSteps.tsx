// src/components/dashboard/SetupSteps.tsx
// What a new trainee still has to do before the platform can count anything for them.
// The dashboard drops it once every step is done.
import { type ReactNode } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { COMMUNITY } from "@/config/community";
import { cn } from "@/lib/utils";

interface SetupStepsProps {
  hasName: boolean;
  handleVerified: boolean;
  hasGroup: boolean;
}

const linkClass = "cf-nav-tab font-bold text-sky-700 underline-offset-2 hover:underline dark:text-sky-400";

export function SetupSteps({ hasName, handleVerified, hasGroup }: SetupStepsProps) {
  const steps: { title: string; done: boolean; how: ReactNode }[] = [
    { title: "Your full name", done: hasName, how: "Write it in the box above, so coaches know who you are." },
    {
      title: "Your Codeforces handle",
      done: handleVerified,
      how: (
        <>
          Solves and duels count from here.{" "}
          <Link href="/settings" className={linkClass}>
            Link it now
          </Link>
        </>
      ),
    },
    {
      title: "Your training group",
      done: hasGroup,
      how: (
        <>
          A coach adds you, then your sheets open.
          {COMMUNITY.channels.discord && (
            <>
              {" "}
              <a href={COMMUNITY.channels.discord} target="_blank" rel="noopener noreferrer" className={linkClass}>
                Ask on Discord
              </a>
            </>
          )}
        </>
      ),
    },
  ];
  const done = steps.filter((step) => step.done).length;
  if (done === steps.length) return null;

  return (
    <section
      aria-labelledby="setup-steps"
      className="rounded border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5"
    >
      <h2 id="setup-steps" className="text-sm font-bold tracking-tight text-gray-900 dark:text-gray-100">
        Get started <span className="font-mono text-xs text-gray-500 dark:text-gray-400">{done}/{steps.length}</span>
      </h2>
      <ol className="mt-3 grid gap-3 sm:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.title} className="flex items-start gap-2.5 text-xs">
            <span
              aria-hidden="true"
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono font-bold",
                step.done
                  ? "bg-emerald-600 text-white"
                  : "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
              )}
            >
              {step.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={cn("font-bold", step.done ? "text-gray-500 dark:text-gray-400" : "text-gray-900 dark:text-gray-100")}>
                {step.title}
                {step.done && <span className="sr-only"> (done)</span>}
              </p>
              {!step.done && <p className="mt-0.5 leading-relaxed text-gray-600 dark:text-gray-300">{step.how}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
