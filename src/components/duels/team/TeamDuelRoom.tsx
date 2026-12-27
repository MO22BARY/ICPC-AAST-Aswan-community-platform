// src/components/duels/team/TeamDuelRoom.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Check, Copy, ExternalLink, Loader2, Lock, Trophy, X } from "lucide-react";
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { Toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-error";
import { displayNameClass } from "@/lib/community-title";
import { isStaff } from "@/lib/roles";
import type { TeamDuelView } from "@/lib/team-duel-store";
import { DUEL_RULES, everySolveCounts, teamName } from "@/lib/duel-rules";
import { cn } from "@/lib/utils";
import { clock, DuelCard, duelFacts, problemLetter, runningClock } from "../duel-card";
import { TEAM_LOOK } from "./team-ui";
import { TeamScoreboard } from "./TeamScoreboard";

const POLL_MS = { LOBBY: 3_000, ACTIVE: 6_000 } as const;

/** A team duel on the arena page, from its lobby to its result. */
export function TeamDuelRoom({
  duelId,
  onChanged,
  onClose,
}: {
  duelId: string;
  /** Something the arena's list shows has changed. */
  onChanged: () => void;
  onClose: () => void;
}) {
  const { data: session } = useSession();
  const [duel, setDuel] = useState<TeamDuelView | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [offset, setOffset] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const url = `/api/team-duels/${encodeURIComponent(duelId)}`;

  /** Answers can overtake each other; an older one never replaces a newer one. */
  const show = useCallback((next: TeamDuelView) => {
    setOffset(new Date(next.now).getTime() - Date.now());
    setDuel((shown) => (shown && shown.now > next.now ? shown : next));
  }, []);

  const loading = useRef(false);
  const load = useCallback(
    async (sync: boolean) => {
      if (loading.current) return;
      loading.current = true;
      try {
        const res = await fetch(
          url,
          sync
            ? { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"action":"sync"}' }
            : { cache: "no-store" },
        );
        const body = await res.json().catch(() => null);
        if (res.ok && body) {
          setMissing(null);
          show(body);
        } else if (res.status !== 401) {
          setMissing(apiErrorMessage(body, "The team duel could not be loaded."));
        }
      } catch {
        setMissing("The team duel could not be loaded. Trying again.");
      } finally {
        loading.current = false;
      }
    },
    [show, url],
  );

  const act = async (body: Record<string, unknown> & { action: string }) => {
    setBusy(body.action);
    setToast(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const reply = await res.json().catch(() => null);
      if (!res.ok || !reply) throw new Error(apiErrorMessage(reply));
      show(reply);
      onChanged();
      if (body.action === "leave") onClose();
    } catch (err) {
      setToast({ text: err instanceof Error ? err.message : "The request could not be saved.", ok: false });
      void load(false);
    } finally {
      setBusy(null);
    }
  };

  const status = duel?.status;
  // The result shows up in the list as soon as it is known here.
  useEffect(() => {
    if (status === "COMPLETED" || status === "CANCELLED" || status === "ACTIVE") onChanged();
  }, [status, onChanged]);
  // A sprint's next problem opens on the clock, so nobody should see it seconds late.
  const closesAt = duel?.closesAt ? new Date(duel.closesAt).getTime() : null;
  const problemClosed = closesAt !== null && nowMs + offset >= closesAt;
  useEffect(() => {
    if (problemClosed) void load(false);
  }, [problemClosed, load]);
  useEffect(() => {
    void load(false);
  }, [load]);
  useEffect(() => {
    // A finished duel stands still; one that failed to load is asked for again.
    const every = !status
      ? POLL_MS.ACTIVE
      : status === "LOBBY" || status === "ACTIVE"
        ? POLL_MS[status]
        : null;
    if (every === null) return;
    const refresh = () => {
      if (!document.hidden) void load(status === "ACTIVE");
    };
    if (status === "ACTIVE") refresh();
    const timer = window.setInterval(refresh, every);
    // Players come back from Codeforces and want the score now.
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [status, load]);
  useEffect(() => {
    if (status !== "ACTIVE") return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [status]);

  const anchor = { id: `team-duel-${duelId}`, className: "scroll-mt-20 font-sans" };
  const closeButton = (
    <Button variant="outline" size="sm" onClick={onClose} className="h-8 px-3 text-xs font-bold">
      Close
    </Button>
  );

  if (!duel) {
    return (
      <div {...anchor}>
        <DuelCard state={missing ? "closed" : "waiting"} chips={["Team duel"]} aside={missing && closeButton}>
          <p className="text-center text-sm text-gray-600 dark:text-zinc-300">{missing ?? "Loading…"}</p>
        </DuelCard>
      </div>
    );
  }

  const me = duel.players.find((p) => p.id === duel.me);
  const active = duel.status === "ACTIVE";
  const inPlay = active || duel.status === "LOBBY";
  const inside = Boolean(me && !me.left);
  const confirmed = async (question: Parameters<typeof confirmAction>[0], action: string) => {
    if (await confirmAction(question)) void act({ action });
  };

  return (
    <div {...anchor}>
      {toast && (
        <Toast variant={toast.ok ? "success" : "error"} onDismiss={() => setToast(null)}>
          {toast.text}
        </Toast>
      )}
      <DuelCard
        state={
          active ? "live" : duel.status === "LOBBY" ? "waiting" : duel.status === "CANCELLED" ? "closed" : "done"
        }
        chips={[
          duel.hostName ? `${duel.hostName}'s team duel` : "Team duel",
          DUEL_RULES[duel.rules].label,
          duel.teams === 2 ? `${duel.teamSize}v${duel.teamSize}` : `${duel.teams} teams of ${duel.teamSize}`,
        ]}
        aside={
          <>
            <span className="font-mono text-xs font-semibold tracking-wide text-gray-500 dark:text-zinc-400">
              {duelFacts(duel)}
            </span>
            {inPlay && isStaff(session?.user?.role) && (
              <Button
                variant="ghost"
                size="sm"
                disabled={busy !== null}
                className="h-7 px-2 text-[11px] text-gray-600 dark:text-zinc-300 dark:hover:text-accent-foreground"
                onClick={() =>
                  confirmed(
                    {
                      title: "Call this duel off?",
                      body: "It ends for everyone, without a result.",
                      action: "Call it off",
                    },
                    "cancel",
                  )
                }
              >
                Call it off
              </Button>
            )}
            {active && inside && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy !== null}
                className="h-7 gap-1 px-2.5 text-[11px] text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                onClick={() =>
                  confirmed(
                    {
                      title: "Leave the duel?",
                      body: "Your team plays on without you. What you solved so far still counts.",
                      action: "Leave",
                    },
                    "leave",
                  )
                }
              >
                <X className="h-3 w-3" /> Leave
              </Button>
            )}
          </>
        }
        footer={
          duel.status === "LOBBY" ? (
            <LobbyActions duel={duel} me={me} busy={busy} act={act} closeButton={closeButton} />
          ) : (
            <>
              <span>{active ? "Submissions go to Codeforces" : "Unrated, no XP"}</span>
              {active && inside ? (
                <span className="font-mono text-[11px]">verdicts come by themselves</span>
              ) : (
                closeButton
              )}
            </>
          )
        }
      >
        {duel.status === "CANCELLED" && (
          <p className="text-center text-sm text-gray-600 dark:text-zinc-300">
            This duel was closed without a result.
          </p>
        )}
        {duel.status === "LOBBY" && <Lobby duel={duel} me={me} busy={busy} act={act} onToast={setToast} />}
        {(active || duel.status === "COMPLETED") && (
          <>
            <Headline duel={duel} nowMs={nowMs + offset} playing={inside} />
            <div className="mt-5">
              <TeamScoreboard duel={duel} />
            </div>
            <Problems duel={duel} />
          </>
        )}
      </DuelCard>
    </div>
  );
}

function Problems({ duel }: { duel: TeamDuelView }) {
  return (
    <ol className="mt-4 divide-y divide-gray-100 border-t border-gray-100 dark:divide-zinc-800/80 dark:border-zinc-800/80">
      {duel.problems.map((p) => (
        <li key={p.id} className="flex items-center gap-3 py-2.5">
          <span className="w-6 text-center font-mono text-sm font-bold text-sky-700 dark:text-cyan-300">
            {problemLetter(p.order)}
          </span>
          {p.open ? (
            <a
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="cf-nav-tab flex min-w-0 flex-1 items-center gap-1.5 text-sm font-semibold text-gray-900 hover:underline dark:text-gray-50"
            >
              <span className="truncate">{p.name}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-gray-400" aria-hidden="true" />
            </a>
          ) : (
            <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-semibold text-gray-500 dark:text-zinc-400">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Not open yet
            </span>
          )}
          <span className="font-mono text-xs text-gray-500 dark:text-zinc-400">
            {[p.rating, everySolveCounts(duel.rules) ? null : `${p.points} pts`].filter(Boolean).join(" · ")}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Headline({ duel, nowMs, playing }: { duel: TeamDuelView; nowMs: number; playing: boolean }) {
  if (duel.status === "ACTIVE") {
    const { left, note } = runningClock(duel, nowMs, playing);
    return (
      <div className="text-center">
        <p className="font-mono text-3xl font-bold tabular-nums tracking-tight text-gray-900 dark:text-gray-50 sm:text-4xl">
          {clock(left)}
        </p>
        {note && <p className="mt-1.5 text-xs font-medium text-gray-600 dark:text-zinc-300">{note}</p>}
      </div>
    );
  }
  const myTeam = duel.players.find((p) => p.id === duel.me)?.team;
  const winner = duel.winnerTeam;
  const how =
    duel.ending === "walkover" ? "Everyone else left" : duel.ending === "time" ? "Time ran out" : winner === null ? null : "The lead could not be caught";
  return (
    <div className="text-center">
      <h2
        className={cn(
          "flex items-center justify-center gap-2 text-3xl font-extrabold tracking-tight sm:text-4xl",
          winner === null ? "text-gray-800 dark:text-gray-100" : TEAM_LOOK[winner].text,
        )}
      >
        {winner !== null && <Trophy className="h-7 w-7 text-amber-500 sm:h-8 sm:w-8" aria-hidden="true" />}
        {winner === null ? "Draw" : winner === myTeam ? "Your team won" : `${teamName(winner)} won`}
      </h2>
      {how && <p className="mt-1.5 text-xs font-medium text-gray-600 dark:text-zinc-300">{how}</p>}
    </div>
  );
}

function Lobby({
  duel,
  me,
  busy,
  act,
  onToast,
}: {
  duel: TeamDuelView;
  me?: TeamDuelView["players"][number];
  busy: string | null;
  act: (body: Record<string, unknown> & { action: string }) => Promise<void>;
  onToast: (toast: { text: string; ok: boolean }) => void;
}) {
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/duels?team=${duel.id}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      onToast({ text: "Link copied.", ok: true });
    } catch {
      onToast({ text: "Copy was blocked. Select the link and copy it.", ok: false });
    }
  };

  return (
    <>
      <div className="flex gap-2">
        <input
          readOnly
          value={link}
          aria-label="Link to share"
          onFocus={(e) => e.target.select()}
          className="h-10 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 font-mono text-xs text-gray-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
        />
        <Button
          type="button"
          variant="outline"
          className="h-10 shrink-0 gap-1.5 text-xs font-bold"
          onClick={copy}
        >
          <Copy className="h-3.5 w-3.5" /> Copy link
        </Button>
      </div>
      <div
        className={cn("mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2", duel.teams % 3 === 0 && "lg:grid-cols-3")}
      >
        {Array.from({ length: duel.teams }, (_, team) => {
          const members = duel.players.filter((p) => p.team === team);
          const free = duel.teamSize - members.length;
          return (
            <section
              key={team}
              aria-label={teamName(team)}
              className="min-w-0 rounded-2xl bg-gray-500/[0.07] p-3 dark:bg-white/[0.04]"
            >
              <div className="flex h-8 items-center justify-between gap-2">
                <h3 className={cn("flex items-center gap-2 text-sm font-bold", TEAM_LOOK[team].text)}>
                  <span className={cn("h-2.5 w-2.5 rounded-full", TEAM_LOOK[team].dot)} aria-hidden="true" />
                  {teamName(team)}
                </h3>
                {me?.team !== team && free > 0 && (
                  <Button
                    variant={me ? "outline" : "primaryBlue"}
                    size="sm"
                    className="h-8 px-3 text-xs font-bold"
                    disabled={busy !== null}
                    onClick={() => act({ action: "join", team })}
                  >
                    {me ? "Move here" : "Join"}
                  </Button>
                )}
              </div>
              <ul className="mt-2 space-y-1">
                {members.map((p) => (
                  <li key={p.id} className="flex h-9 items-center gap-2 text-sm">
                    <span
                      title={p.ready ? "Ready" : "Not ready"}
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                        p.ready ? "bg-emerald-600 text-white" : "bg-gray-500/20",
                      )}
                    >
                      {p.ready && <Check className="h-3 w-3" aria-hidden="true" />}
                      <span className="sr-only">{p.ready ? "Ready" : "Not ready"}</span>
                    </span>
                    <bdi
                      className={cn(
                        "min-w-0 flex-1 truncate text-left font-semibold",
                        displayNameClass(p.username, p.cfRating, p.titleColor),
                      )}
                    >
                      {p.name}
                    </bdi>
                    {p.id === me?.id ? (
                      <span className="text-[11px] font-bold text-gray-500 dark:text-zinc-400">You</span>
                    ) : (
                      duel.isHost && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          aria-label={`Remove ${p.name}`}
                          disabled={busy !== null}
                          onClick={() => act({ action: "remove", playerId: p.id })}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      )
                    )}
                  </li>
                ))}
                {Array.from({ length: free }, (_, i) => (
                  <li
                    key={i}
                    className="flex h-9 items-center gap-2 text-sm text-gray-500 dark:text-zinc-400"
                  >
                    <span
                      className="h-5 w-5 rounded-full border border-dashed border-gray-400/70"
                      aria-hidden="true"
                    />
                    Free place
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function LobbyActions({
  duel,
  me,
  busy,
  act,
  closeButton,
}: {
  duel: TeamDuelView;
  me?: TeamDuelView["players"][number];
  busy: string | null;
  act: (body: Record<string, unknown> & { action: string }) => Promise<void>;
  closeButton: React.ReactNode;
}) {
  const places = duel.teams * duel.teamSize;
  const allReady = !duel.startBlock;
  const status =
    busy === "start" || (busy === "ready" && duel.players.length === places)
      ? "Getting the problems ready…"
      : !me
        ? "Pick a team to join."
        : allReady
          ? duel.isHost
            ? "Everyone here is ready. Start now or wait for more players."
            : "Everyone here is ready. The host can start."
          : !me.ready
            ? "Press ready when you are set."
            : duel.startBlock;
  return (
    <>
      <p className="text-xs text-gray-600 dark:text-zinc-300" aria-live="polite">
        <span className="mr-2 font-mono font-bold">
          {duel.players.length}/{places}
        </span>
        {status}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {!me && closeButton}
        {me && (
          <>
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-3 text-xs font-bold"
              disabled={busy !== null}
              onClick={async () => {
                const sure =
                  !duel.isHost ||
                  (await confirmAction({
                    title: "Close the lobby?",
                    body: "You are the host, so leaving closes it for everyone.",
                    action: "Close it",
                  }));
                if (sure) void act({ action: "leave" });
              }}
            >
              {duel.isHost ? "Close lobby" : "Leave"}
            </Button>
            <Button
              variant={me.ready ? "outline" : "primaryBlue"}
              size="sm"
              className="h-8 px-3 text-xs font-bold"
              disabled={busy !== null}
              onClick={() => act({ action: "ready", ready: !me.ready })}
            >
              {me.ready ? "Not ready" : "Ready"}
            </Button>
            {duel.isHost && allReady && (
              <Button
                variant="primaryBlue"
                size="sm"
                className="h-8 gap-1.5 px-3 text-xs font-bold"
                disabled={busy !== null}
                onClick={() => act({ action: "start" })}
              >
                {busy === "start" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Start
              </Button>
            )}
          </>
        )}
      </div>
    </>
  );
}
