// src/components/camp/CampDialog.tsx
"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Lock } from "lucide-react";
import { PassField, PassFrame, PassLevel } from "@/components/camp/CampPass";
import { CampSeal } from "@/components/camp/CampSeal";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { Form } from "@/components/forms/form";
import { FormField } from "@/components/forms/form-field";
import { HandleVerificationWizard } from "@/components/master-plan/HandleVerificationWizard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { COMMUNITY } from "@/config/community";
import { apiErrorMessage } from "@/lib/api-error";
import { campRequestSchema, latinDigits, STUDY_YEARS, type Level2Check, type MyCamp } from "@/lib/camp";
import { LEVEL_1, LEVEL_2, type AuthorableLevel } from "@/lib/squad-level";
import { cn } from "@/lib/utils";

const CAMP = COMMUNITY.season.name;

type Step = "handle" | "about" | "level" | "sent";
const STEPS: { key: Step; label: string }[] = [
  { key: "handle", label: "Handle" },
  { key: "about", label: "About you" },
  { key: "level", label: "Level" },
];
const HEADINGS: Record<Step, { title: string; text: string }> = {
  handle: {
    title: "Show that your handle is yours",
    text: "We give you a problem. Submit a compile error to it on Codeforces, then come back here.",
  },
  about: { title: "About you", text: "This is what the coach reads, and what your pass says." },
  level: { title: "Pick your level", text: "The coach has the last word, and tells you here." },
  sent: { title: "Request sent", text: "A coach reads it next. The answer comes to this page and to your bell." },
};

interface CampDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  me: MyCamp;
  /** What the page knows is out of date: the handle was just verified, or the server refused. */
  onStale: () => void;
  onSent: () => void;
}

export function CampDialog({ open, onOpenChange, me, onStale, onSent }: CampDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100vw-1rem)] gap-0 overflow-x-hidden rounded-2xl p-0 sm:max-w-3xl">
        {/* Inside the dialog, so closing it forgets the steps and opening it starts them again. */}
        <CampSteps me={me} onStale={onStale} onSent={onSent} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

type Draft = { name: string; university: string; studyYear: string; whatsapp: string; level: number };
type Errors = Partial<Record<keyof Draft, string>>;
const aboutSchema = campRequestSchema.omit({ level: true });

function CampSteps({
  me,
  onStale,
  onSent,
  onClose,
}: Pick<CampDialogProps, "me" | "onStale" | "onSent"> & { onClose: () => void }) {
  const [editing] = useState(me.state === "pending");
  const [startedAt] = useState<Step>(me.handleVerified ? "about" : "handle");
  const [step, setStep] = useState<Step>(startedAt);
  const [back, setBack] = useState(false);
  const [draft, setDraft] = useState<Draft>({
    name: me.name,
    university: me.request?.university ?? "",
    studyYear: me.request?.studyYear ?? "",
    whatsapp: me.request?.whatsapp ?? "",
    level: me.request?.level ?? (me.level2.from === LEVEL_2 && me.level2.met ? LEVEL_2 : LEVEL_1),
  });
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const set = (change: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...change }));
    setErrors((current) => {
      const left = { ...current };
      for (const field of Object.keys(change)) delete left[field as keyof Draft];
      return left;
    });
  };
  const go = (next: Step, backwards = false) => {
    setBack(backwards);
    setFailure(null);
    setStep(next);
  };

  // The wizard answers first; the member's own data says so a moment later.
  useEffect(() => {
    if (step === "handle" && me.handleVerified) go("about");
  }, [step, me.handleVerified]);

  // A new step is read from its top, by eye and by screen reader.
  const heading = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) firstStep.current = false;
    else heading.current?.focus();
  }, [step]);

  const checkAbout = (event: FormEvent) => {
    event.preventDefault();
    const parsed = aboutSchema.safeParse(draft);
    if (parsed.success) return go("level");
    const { fieldErrors } = parsed.error.flatten();
    setErrors(Object.fromEntries(Object.entries(fieldErrors).map(([field, messages]) => [field, messages?.[0]])));
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    setFailure(null);
    setSending(true);
    try {
      const res = await fetch("/api/camp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) {
        setFailure(apiErrorMessage(await res.json().catch(() => ({})), "The request was not sent."));
        // A refusal means the page behind is out of date, such as a registration that closed meanwhile.
        onStale();
        return;
      }
      go("sent");
      onSent();
    } catch {
      setFailure("Could not reach the server. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const at = STEPS.findIndex((item) => item.key === step);
  const { title, text } = HEADINGS[step];
  const sent = step === "sent";

  return (
    <div className="grid sm:grid-cols-[minmax(0,1fr)_250px]">
      <div className={cn("min-w-0 p-5 sm:p-6", sent && "sm:flex sm:flex-col sm:justify-center sm:p-10")}>
        <DialogHeader className="space-y-0">
          <DialogTitle className="sr-only">{editing ? "Edit your request" : `Register for ${CAMP}`}</DialogTitle>
          <DialogDescription className="sr-only">{text}</DialogDescription>
        </DialogHeader>

        {!sent && (
          <ol className="mb-5 flex gap-2 pr-8" aria-label="Steps">
            {STEPS.map((item, i) => {
              const done = i < at;
              return (
                <li key={item.key} aria-current={i === at ? "step" : undefined} className="flex-1">
                  <span className="block h-1 overflow-hidden rounded-full bg-gray-500/20" aria-hidden="true">
                    <span
                      className={cn(
                        "block h-full origin-left rounded-full bg-sky-600 transition-transform duration-500 ease-out motion-reduce:transition-none",
                        i <= at ? "scale-x-100" : "scale-x-0"
                      )}
                    />
                  </span>
                  <span
                    className={cn(
                      "mt-1.5 flex items-center gap-1 text-[11px]",
                      i === at ? "font-bold text-gray-900 dark:text-gray-100" : "text-gray-600 dark:text-gray-400"
                    )}
                  >
                    {done && <Check className="h-3 w-3" strokeWidth={3} aria-label="Done" />}
                    {item.label}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        <div
          key={step}
          className={cn(
            "duration-300 ease-out animate-in fade-in motion-reduce:animate-none",
            sent ? "zoom-in-95" : back ? "slide-in-from-left-6" : "slide-in-from-right-6"
          )}
        >
          <h2
            ref={heading}
            tabIndex={-1}
            className="text-xl font-extrabold tracking-tight text-gray-900 outline-none dark:text-gray-50"
          >
            {sent && editing ? "Request updated" : title}
          </h2>
          <p className="mb-5 mt-1 text-[13px] leading-relaxed text-gray-600 dark:text-gray-300">{text}</p>

          {step === "handle" && <HandleVerificationWizard compact onVerified={onStale} />}
          {step === "about" && (
            <Form onSubmit={checkAbout} noValidate>
              <AboutFields draft={draft} errors={errors} set={set} />
              <Footer>
                <Button type="submit" variant="primaryBlue" className="h-10 px-5 font-bold">
                  Next: your level
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Footer>
            </Form>
          )}
          {step === "level" && (
            <Form onSubmit={send} noValidate>
              <LevelCards level={draft.level} check={me.level2} onPick={(level) => set({ level })} />
              {failure && (
                <AlertBanner variant="error" className="mt-4">
                  {failure}
                </AlertBanner>
              )}
              <Footer>
                <Button type="button" variant="ghost" className="h-10" disabled={sending} onClick={() => go("about", true)}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </Button>
                <Button type="submit" variant="primaryBlue" disabled={sending} className="h-10 px-5 font-bold">
                  {sending ? "Sending..." : editing ? "Save changes" : "Send request"}
                </Button>
              </Footer>
            </Form>
          )}
          {sent && (
            <Button variant="primaryBlue" className="h-10 w-full px-8 font-bold sm:w-auto" onClick={onClose}>
              Done
            </Button>
          )}
        </div>
      </div>

      {/* The pass they are filling in. A phone shows it at the end, when there is something on it. */}
      <div
        className={cn(
          "border-gray-200 bg-gray-500/[0.06] p-5 dark:border-zinc-800 dark:bg-black/40 sm:flex sm:flex-col sm:justify-center sm:border-l sm:p-6",
          sent ? "order-first border-b pt-12 sm:order-none sm:border-b-0 sm:pt-6" : "hidden"
        )}
      >
        <PassFrame
          label="Your camp pass"
          className={cn("mx-auto w-full max-w-[230px]", sent && "camp-thud")}
          stub={
            <PassLevel
              level={draft.level}
              note={sent && <CampSeal ink="sent" fresh className="-my-4 -mr-2">{editing ? "Saved" : "Sent"}</CampSeal>}
            />
          }
        >
          <div className="space-y-3 px-5 pb-5 pt-4">
            <p className="text-sm font-extrabold leading-tight">{COMMUNITY.season.fullName}</p>
            <dl className="space-y-2.5">
              <PassField label="Name" value={draft.name} />
              <PassField label="Handle" value={me.handle ?? ""} mono />
              <PassField label="University" value={draft.university} />
              <PassField label="Year" value={draft.studyYear} />
            </dl>
          </div>
        </PassFrame>
      </div>
    </div>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex items-center justify-end gap-2">{children}</div>;
}

function AboutFields({
  draft,
  errors,
  set,
}: {
  draft: Draft;
  errors: Errors;
  set: (change: Partial<Draft>) => void;
}) {
  return (
    <div className="space-y-4 text-xs">
      <FormField label="Full name" error={errors.name} hint="First, middle and last name.">
        <Input
          dir="auto"
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
          autoComplete="name"
          className="h-10"
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="University" error={errors.university}>
          <Input
            dir="auto"
            value={draft.university}
            onChange={(e) => set({ university: e.target.value })}
            placeholder="University or school"
            className="h-10"
          />
        </FormField>
        <FormField label="WhatsApp number" error={errors.whatsapp} hint="Only the coaches see it.">
          <Input
            type="tel"
            dir="ltr"
            inputMode="tel"
            autoComplete="tel"
            value={draft.whatsapp}
            onChange={(e) => set({ whatsapp: latinDigits(e.target.value) })}
            placeholder="01012345678"
            className="h-10 font-mono"
          />
        </FormField>
      </div>
      <fieldset aria-describedby={errors.studyYear ? "camp-year-error" : undefined}>
        <legend className="mb-1.5 text-sm font-semibold text-gray-700 dark:text-gray-300">Year</legend>
        <div className="flex flex-wrap gap-1.5">
          {STUDY_YEARS.map((year) => (
            <label key={year} className="cursor-pointer">
              <input
                type="radio"
                name="camp-year"
                value={year}
                checked={draft.studyYear === year}
                onChange={() => set({ studyYear: year })}
                className="peer sr-only"
              />
              <span className="block rounded-full border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 transition-colors hover:border-sky-500 peer-checked:border-sky-600 peer-checked:bg-sky-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-sky-500 peer-focus-visible:ring-offset-2 dark:border-zinc-700 dark:text-gray-200">
                {year}
              </span>
            </label>
          ))}
        </div>
        {errors.studyYear && (
          <p id="camp-year-error" className="mt-1.5 font-mono text-[11px] text-red-600">
            {errors.studyYear}
          </p>
        )}
      </fieldset>
    </div>
  );
}

const RING = 2 * Math.PI * 20;

/** How much of the way to Level 2 is behind them. */
function LevelRing({ solved, needed }: { solved: number; needed: number }) {
  const [drawn, setDrawn] = useState(0);
  const share = needed === 0 ? 1 : Math.min(1, solved / needed);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setDrawn(share));
    return () => cancelAnimationFrame(frame);
  }, [share]);
  const met = share === 1;
  return (
    <span className="relative flex h-14 w-14 shrink-0 items-center justify-center">
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="24" cy="24" r="20" fill="none" strokeWidth="4" className="stroke-gray-500/20" />
        <circle
          cx="24"
          cy="24"
          r="20"
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - drawn)}
          className={cn(
            "transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none",
            solved === 0 ? "opacity-0" : met ? "stroke-emerald-600 dark:stroke-emerald-400" : "stroke-sky-600"
          )}
        />
      </svg>
      <span className="font-mono text-[11px] font-bold text-gray-900 dark:text-gray-100">
        {solved}/{needed}
      </span>
    </span>
  );
}

function level2Hint({ from, solved, needed, met }: Level2Check): string {
  if (met === null) return "You are new here, so a coach decides after reading your request.";
  if (met) return `Open to you. You solved ${solved} Level ${from} problems.`;
  const more = needed - solved;
  return `Solve ${more} more Level ${from} ${more === 1 ? "problem" : "problems"} to open it.`;
}

function LevelCards({
  level,
  check,
  onPick,
}: {
  level: number;
  check: Level2Check;
  onPick: (level: AuthorableLevel) => void;
}) {
  const hints: Record<AuthorableLevel, string> = { [LEVEL_1]: "Open to everybody.", [LEVEL_2]: level2Hint(check) };
  return (
    <fieldset>
      <legend className="sr-only">Level</legend>
      <div className="grid gap-3">
        {([LEVEL_1, LEVEL_2] as const).map((option) => {
          const locked = option === LEVEL_2 && check.met === false;
          const picked = level === option;
          return (
            <label
              key={option}
              className={cn(
                "relative flex items-center gap-4 rounded-xl border-2 p-4 transition-[border-color,background-color,transform] duration-200 focus-within:ring-2 focus-within:ring-sky-500 focus-within:ring-offset-2",
                locked ? "cursor-not-allowed border-dashed border-gray-300 dark:border-zinc-700" : "cursor-pointer",
                picked && "border-sky-600 bg-sky-500/10",
                !picked && !locked && "border-gray-300 hover:border-sky-400 dark:border-zinc-700"
              )}
            >
              <input
                type="radio"
                name="camp-level"
                value={option}
                checked={picked}
                disabled={locked}
                onChange={() => onPick(option)}
                className="sr-only"
              />
              <span
                className={cn(
                  "w-9 shrink-0 text-center font-mono text-4xl font-extrabold leading-none transition-colors",
                  picked ? "text-sky-700 dark:text-sky-300" : "text-gray-500 dark:text-gray-400"
                )}
                aria-hidden="true"
              >
                {option}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-bold text-gray-900 dark:text-gray-100">
                  Level {option}
                  {locked && <Lock className="h-3.5 w-3.5 text-gray-500 dark:text-gray-400" aria-label="Locked" />}
                </span>
                <span className="mt-0.5 block text-[13px] leading-snug text-gray-600 dark:text-gray-300">
                  {hints[option]}
                </span>
              </span>
              {option === LEVEL_2 && check.met !== null && <LevelRing solved={check.solved} needed={check.needed} />}
              {picked && !(option === LEVEL_2 && check.met !== null) && (
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-600 text-[#fff] duration-200 animate-in zoom-in-50 motion-reduce:animate-none">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
