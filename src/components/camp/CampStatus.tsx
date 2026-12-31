// src/components/camp/CampStatus.tsx
"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowRight, MessageCircle, Snowflake } from "lucide-react";
import { CampDialog } from "@/components/camp/CampDialog";
import { CampClock, CampRoute, PassField, PassFrame, PassLevel } from "@/components/camp/CampPass";
import { CampSeal } from "@/components/camp/CampSeal";
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { Toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { COMMUNITY } from "@/config/community";
import { useApi } from "@/hooks/use-api";
import { apiErrorMessage } from "@/lib/api-error";
import { CAMP_REGISTER_PATH, type CampAnswer, type MyCamp } from "@/lib/camp";
import { formatCairoDay } from "@/lib/profile-fields";
import { isStaff } from "@/lib/roles";
import { waitLabel } from "@/lib/server-time";
import { cn } from "@/lib/utils";

const { name: CAMP, fullName: CAMP_YEAR } = COMMUNITY.season;
/** The group whose seal this browser already saw fall. */
const SEALED_KEY = "camp-sealed";

const mainButton = "h-10 w-full whitespace-nowrap px-5 text-[13px] font-bold sm:w-auto";
const quietButton =
  "h-10 flex-1 border-camp-line bg-transparent text-[13px] text-camp-ink hover:bg-camp-stub hover:text-camp-ink sm:flex-none";

function readSealed(): string | null {
  try {
    return localStorage.getItem(SEALED_KEY);
  } catch {
    return null;
  }
}

function ChatButton({ url, className }: { url: string; className?: string }) {
  return (
    <Button asChild variant="primaryBlue" className={cn(mainButton, className)}>
      <a href={url} target="_blank" rel="noopener noreferrer" className="cf-nav-tab">
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        Join the WhatsApp group
      </a>
    </Button>
  );
}

/**
 * Whoever followed the shared link or the bell came to register. The address is cleaned at once,
 * so following it a second time from this page asks again.
 */
function RegisterLink({ onFollow }: { onFollow: () => void }) {
  // By its own name: an app that shares the link may add parameters of its own.
  const followed = useSearchParams().get("camp") === "register";
  useEffect(() => {
    if (!followed) return;
    window.history.replaceState(null, "", window.location.pathname);
    onFollow();
  }, [followed, onFollow]);
  return null;
}

/** One quiet line, for what needs no pass. */
function Line({ title, text, action, className }: { title: string; text?: string; action?: ReactNode; className?: string }) {
  return (
    <section
      aria-label={title}
      className={cn(
        "flex flex-col gap-3 rounded border border-gray-300 bg-white p-3.5 dark:border-zinc-700 dark:bg-zinc-900 sm:flex-row sm:items-center",
        className
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Snowflake className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="text-sm font-bold tracking-tight text-gray-900 dark:text-gray-100">{title}</h2>
          {text && <p className="mt-0.5 text-xs leading-relaxed text-gray-600 dark:text-gray-300">{text}</p>}
        </div>
      </div>
      {action}
    </section>
  );
}

const stageOf = (me: MyCamp | null): number => {
  if (me?.state === "accepted") return 4;
  if (me?.state === "pending") return 2;
  return me?.handleVerified ? 1 : 0;
};

/**
 * The member's camp pass: blank while registration is open, filled in while a request waits,
 * sealed once it is accepted. `full` keeps it whole after that; elsewhere it folds to one line.
 */
export function CampStatus({ className, full }: { className?: string; full?: boolean }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { data, refetch } = useApi<CampAnswer>("/api/camp");
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const me = data?.me ?? null;
  const left = data?.closesAt ? Date.parse(data.closesAt) - now : 0;
  const open = data?.phase === "open" && left > 0;
  const canSend = open && me !== null && (me.state === "none" || me.state === "rejected");

  // The seal falls in front of the member once; afterwards the pass is simply sealed.
  const group = me?.group?.name ?? null;
  const [seal, setSeal] = useState<"unknown" | "fresh" | "seen">("unknown");
  useEffect(() => {
    if (!group) return;
    const seen = readSealed() === group;
    setSeal(seen ? "seen" : "fresh");
    if (seen) return;
    try {
      localStorage.setItem(SEALED_KEY, group);
    } catch {
      // Then it falls again next time.
    }
  }, [group]);

  if (!data || status === "loading") return null;
  // A coach who trains in no group runs the camp from the settings instead of joining it.
  if (me?.state === "none" && isStaff(session?.user?.role) && !session?.user?.squadId) return null;

  const spacing = cn("mb-5", className);
  const starts = data.startsOn ? `Starts ${formatCairoDay(new Date(`${data.startsOn}T12:00:00Z`))}.` : "";

  const withdraw = async () => {
    const sure = await confirmAction({
      title: "Withdraw your request?",
      body: open ? "You can send a new one until registration closes." : "Registration is closed, so you cannot send it again.",
      action: "Withdraw",
    });
    if (!sure) return;
    setBusy(true);
    try {
      const res = await fetch("/api/camp", { method: "DELETE" });
      const answer = await res.json().catch(() => ({}));
      setFeedback(
        res.ok
          ? { text: "Request withdrawn.", ok: true }
          : { text: apiErrorMessage(answer, "The request was not withdrawn."), ok: false }
      );
      refetch();
    } catch {
      setFeedback({ text: "Could not reach the server. Please try again.", ok: false });
    } finally {
      setBusy(false);
    }
  };

  let content: ReactNode;
  if (me?.state === "accepted" && me.group && seal === "seen" && !full) {
    content = (
      <Line
        className={spacing}
        title={`You are in ${me.group.name}`}
        text={starts}
        action={me.group.chatUrl && <ChatButton url={me.group.chatUrl} className="h-9 text-xs" />}
      />
    );
  } else if (!me && !open) {
    if (!data.phase) return null;
    content = <Line className={spacing} title={`${CAMP} registration is closed`} text={starts} />;
  } else if (me && (me.state === "none" || me.state === "rejected") && !open) {
    if (me.state === "none" && !data.phase) return null;
    content = (
      <Line
        className={spacing}
        title={`${CAMP} registration is closed`}
        text={me.state === "rejected" ? `Your request was not accepted. ${me.rejectReason ?? ""}` : starts}
      />
    );
  } else {
    content = (
      <Pass
        className={spacing}
        me={me}
        left={left}
        open={open}
        starts={starts}
        fresh={seal === "fresh"}
        busy={busy}
        onRegister={() => setFormOpen(true)}
        onWithdraw={withdraw}
      />
    );
  }

  return (
    <>
      {content}
      {me && (
        <Suspense>
          <RegisterLink onFollow={() => canSend && setFormOpen(true)} />
        </Suspense>
      )}
      {me && (
        <CampDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          me={me}
          onStale={refetch}
          onSent={() => {
            refetch();
            router.refresh();
          }}
        />
      )}
      {feedback && (
        <Toast variant={feedback.ok ? "success" : "error"} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Toast>
      )}
    </>
  );
}

function Pass({
  me,
  left,
  open,
  starts,
  fresh,
  busy,
  className,
  onRegister,
  onWithdraw,
}: {
  me: MyCamp | null;
  left: number;
  open: boolean;
  starts: string;
  fresh: boolean;
  busy: boolean;
  className?: string;
  onRegister: () => void;
  onWithdraw: () => void;
}) {
  const state = me?.state ?? "none";
  let title = `${CAMP_YEAR} is open`;
  let text: ReactNode = `${starts} Send your request, and a coach puts you in your level.`.trim();
  let stub: ReactNode = <CampClock ms={left} label="Registration closes in" />;
  let actions: ReactNode = me ? (
    <Button variant="primaryBlue" className={mainButton} onClick={onRegister}>
      {me.handleVerified ? `Register for ${CAMP}` : "Verify your handle to register"}
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Button>
  ) : (
    <Button asChild variant="primaryBlue" className={mainButton}>
      <Link href={`/login?callbackUrl=${encodeURIComponent(CAMP_REGISTER_PATH)}`} className="cf-nav-tab">
        Register for {CAMP}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </Button>
  );

  if (state === "accepted") {
    const place = me!.group;
    title = `You are in, ${me!.name.split(/\s+/)[0]}`;
    text = place
      ? place.chatUrl
        ? `${starts} Join the group now, so you miss nothing.`.trim()
        : `${starts} The WhatsApp link comes here soon.`.trim()
      : "A coach is putting you in your group.";
    actions = place?.chatUrl ? <ChatButton url={place.chatUrl} /> : null;
    stub = place ? (
      <PassLevel level={place.level} note={<CampSeal ink="yes" fresh={fresh} className="-my-4 -mr-2">Accepted</CampSeal>} />
    ) : (
      <CampSeal ink="yes">Accepted</CampSeal>
    );
  } else if (state === "pending") {
    title = "Your request is with the coaches";
    text = "The answer comes here and in your bell.";
    stub = (
      <PassLevel
        level={me!.request!.level}
        note={
          <span className="rounded-full border border-dashed border-camp-soft/70 px-2.5 py-1 text-[11px] font-bold text-camp-soft">
            Pending
          </span>
        }
      />
    );
    actions = (
      <>
        {open && (
          <Button variant="outline" disabled={busy} onClick={onRegister} className={quietButton}>
            Edit
          </Button>
        )}
        <Button variant="outline" disabled={busy} onClick={onWithdraw} className={quietButton}>
          {busy ? "Withdrawing..." : "Withdraw"}
        </Button>
      </>
    );
  } else if (state === "rejected") {
    title = "Your request needs a change";
    text = me!.rejectReason;
    stub = (
      <>
        <PassLevel level={me!.request!.level} note={<CampSeal ink="no" className="-my-4 -mr-2">Rejected</CampSeal>} />
        <p className="mt-5 text-xs text-camp-soft">
          Send it again within <b className="text-camp-ink">{waitLabel(left)}</b>
        </p>
      </>
    );
    actions = (
      <Button variant="primaryBlue" className={mainButton} onClick={onRegister}>
        Fix it and send again
      </Button>
    );
  }

  return (
    <PassFrame wide label={title} stub={stub} className={cn(state === "accepted" && fresh && "camp-thud", className)}>
      <div className="flex flex-col gap-3 px-5 pt-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold leading-tight tracking-tight">{title}</h2>
          {text && (
            <p
              dir="auto"
              className={cn(
                "mt-1 max-w-[52ch] break-words text-[13px] leading-relaxed",
                state === "rejected" ? "font-semibold text-camp-no" : "text-camp-soft"
              )}
            >
              {text}
            </p>
          )}
        </div>
        {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
      </div>
      {me && (state === "accepted" || state === "pending") && (
        <dl className="grid grid-cols-2 gap-x-5 gap-y-2 px-5 pt-3 sm:grid-cols-3">
          <PassField label="Name" value={me.name} />
          <PassField label="Handle" value={me.handle ?? ""} mono />
          {(me.group?.name ?? me.request?.university) && (
            <PassField label={me.group ? "Group" : "University"} value={me.group?.name ?? me.request!.university} />
          )}
        </dl>
      )}
      <CampRoute stage={stageOf(me)} className="mt-auto pt-4" />
    </PassFrame>
  );
}
