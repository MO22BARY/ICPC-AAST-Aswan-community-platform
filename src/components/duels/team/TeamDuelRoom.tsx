// src/components/duels/team/TeamDuelRoom.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Check, Copy, ExternalLink, Loader2, Trophy, X } from "lucide-react";
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { Toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-error";
import { displayNameClass } from "@/lib/community-title";
import { isStaff } from "@/lib/roles";
import type { TeamDuelView } from "@/lib/team-duel-store";
import { TEAM_RULES, teamName } from "@/lib/team-duels";
import { cn } from "@/lib/utils";
import { Panel, TEAM_LOOK, TeamDuelHeading } from "./team-ui";
import { problemLetter, TeamScoreboard } from "./TeamScoreboard";

const POLL_MS = { LOBBY: 3_000, ACTIVE: 6_000 } as const;

const summaryOf = (d: TeamDuelView) =>
  `${TEAM_RULES[d.rules].label}, ${d.problemCount} problems rated ${d.ratingMin}–${d.ratingMax}, ${d.durationMinutes} minutes.`;

function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

export function TeamDuelRoom({ duelId }: { duelId: string }) {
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
            : { cache: "no-store" }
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
    [show, url]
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
    } catch (err) {
      setToast({ text: err instanceof Error ? err.message : "The request could not be saved.", ok: false });
      void load(false);
    } finally {
      setBusy(null);
    }
  };

  const status = duel?.status;
  useEffect(() => {
    void load(false);
  }, [load]);
  useEffect(() => {
    // A finished duel stands still; one that failed to load is asked for again.
    const every = !status ? POLL_MS.ACTIVE : status === "LOBBY" || status === "ACTIVE" ? POLL_MS[status] : null;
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

  if (!duel) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 font-sans">
        <TeamDuelHeading title="Team duel">{missing ?? "Loading…"}</TeamDuelHeading>
      </div>
    );
  }

  const me = duel.players.find((p) => p.id === duel.me);
  const staffTool = isStaff(session?.user?.role) && (duel.status === "LOBBY" || duel.status === "ACTIVE") && (
    <Button
      variant="ghost"
      size="sm"
      disabled={busy !== null}
      className="text-xs text-gray-600 dark:text-zinc-300"
      onClick={async () => {
        const sure = await confirmAction({
          title: "Call this duel off?",
          body: "It ends for everyone, without a result.",
          action: "Call it off",
        });
        if (sure) void act({ action: "cancel" });
      }}
    >
      Call it off
    </Button>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-4 font-sans">
      {toast && (
        <Toast variant={toast.ok ? "success" : "error"} onDismiss={() => setToast(null)}>
          {toast.text}
        </Toast>
      )}
      <TeamDuelHeading title={duel.hostName ? `${duel.hostName}'s team duel` : "Team duel"}>
        {summaryOf(duel)}
      </TeamDuelHeading>

      {duel.status === "CANCELLED" && (
        <Panel title="This duel is closed">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-gray-600 dark:text-zinc-300">It ended without a result.</p>
            <Button asChild variant="primaryBlue" className="font-bold">
              <Link href="/duels/team/new" className="cf-nav-tab">
                New team duel
              </Link>
            </Button>
          </div>
        </Panel>
      )}

      {duel.status === "LOBBY" && (
        <Lobby duel={duel} me={me} busy={busy} act={act} onToast={setToast} staffTool={staffTool} />
      )}

      {(duel.status === "ACTIVE" || duel.status === "COMPLETED") && (
        <>
          <Panel
            title={duel.status === "ACTIVE" ? "Live" : "Result"}
            aside={
              <span className="flex items-center gap-2">
                {staffTool}
                {duel.status === "ACTIVE" && me && !me.left && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy !== null}
                    className="h-8 text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400"
                    onClick={async () => {
                      const sure = await confirmAction({
                        title: "Leave the duel?",
                        body: "Your team plays on without you. What you solved so far still counts.",
                        action: "Leave",
                      });
                      if (sure) void act({ action: "leave" });
                    }}
                  >
                    Leave
                  </Button>
                )}
              </span>
            }
          >
            <Headline duel={duel} leftMs={duel.endsAt ? new Date(duel.endsAt).getTime() - nowMs - offset : 0} />
            <div className="mt-5">
              <TeamScoreboard duel={duel} />
            </div>
          </Panel>

          <Panel title="Problems">
            <ol className="divide-y divide-gray-200/70 dark:divide-white/10">
              {duel.problems.map((p) => (
                <li key={p.id}>
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cf-nav-tab group flex items-center gap-3 py-2.5"
                  >
                    <span className="w-6 text-center font-mono text-sm font-bold text-sky-700 dark:text-cyan-300">
                      {problemLetter(p.order)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900 group-hover:underline dark:text-gray-50">
                      {p.name}
                    </span>
                    <span className="font-mono text-xs text-gray-500 dark:text-zinc-400">
                      {p.rating}
                      {duel.rules === "LOCKOUT" && ` · ${p.points} pts`}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ol>
          </Panel>
        </>
      )}
    </div>
  );
}

function Headline({ duel, leftMs }: { duel: TeamDuelView; leftMs: number }) {
  if (duel.status === "ACTIVE") {
    return (
      <div className="text-center">
        <p className="font-mono text-4xl font-bold tabular-nums text-gray-900 dark:text-gray-50">{clock(leftMs)}</p>
        <p className="mt-1 text-xs text-gray-600 dark:text-zinc-300">
          {leftMs > 0
            ? "Submit on Codeforces. Verdicts show up here within seconds."
            : "Time is up. Waiting for the last verdicts."}
        </p>
      </div>
    );
  }
  const myTeam = duel.players.find((p) => p.id === duel.me)?.team;
  const winner = duel.winnerTeam;
  const mine = winner !== null && winner === myTeam;
  const how =
    duel.ending === "walkover" ? "Everyone else left." : duel.ending === "time" ? "Time ran out." : "Settled before the clock.";
  return (
    <div className="text-center">
      <p
        className={cn(
          "flex items-center justify-center gap-2 text-3xl font-extrabold tracking-tight",
          winner === null ? "text-gray-800 dark:text-gray-100" : TEAM_LOOK[winner].text
        )}
      >
        {winner !== null && <Trophy className="h-7 w-7 text-amber-500" aria-hidden="true" />}
        {winner === null ? "Draw" : mine ? "Your team won" : `${teamName(winner)} won`}
      </p>
      <p className="mt-1 text-xs text-gray-600 dark:text-zinc-300">{how}</p>
    </div>
  );
}

function Lobby({
  duel,
  me,
  busy,
  act,
  onToast,
  staffTool,
}: {
  duel: TeamDuelView;
  me?: TeamDuelView["players"][number];
  busy: string | null;
  act: (body: Record<string, unknown> & { action: string }) => Promise<void>;
  onToast: (toast: { text: string; ok: boolean }) => void;
  staffTool: React.ReactNode;
}) {
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/duels/team/${duel.id}`;
  const places = duel.teams * duel.teamSize;
  const full = duel.players.length === places;
  const allReady = !duel.startBlock;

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
      <Panel
        title="Lobby"
        aside={
          <span className="flex items-center gap-2 font-mono text-xs font-bold text-gray-600 dark:text-zinc-300">
            {staffTool}
            {duel.players.length}/{places}
          </span>
        }
      >
        <div className="flex gap-2">
          <input
            readOnly
            value={link}
            aria-label="Link to share"
            onFocus={(e) => e.target.select()}
            className="h-10 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 font-mono text-xs text-gray-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
          />
          <Button type="button" variant="outline" className="h-10 shrink-0 gap-1.5 text-xs font-bold" onClick={copy}>
            <Copy className="h-3.5 w-3.5" /> Copy link
          </Button>
        </div>
        <div className={cn("mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2", duel.teams % 3 === 0 && "lg:grid-cols-3")}>
          {Array.from({ length: duel.teams }, (_, team) => {
            const members = duel.players.filter((p) => p.team === team);
            const free = duel.teamSize - members.length;
            return (
              <section key={team} aria-label={teamName(team)} className="min-w-0 rounded-2xl bg-gray-500/[0.07] p-3 dark:bg-white/[0.04]">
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
                          p.ready ? "bg-emerald-600 text-white" : "bg-gray-500/20"
                        )}
                      >
                        {p.ready && <Check className="h-3 w-3" aria-hidden="true" />}
                        <span className="sr-only">{p.ready ? "Ready" : "Not ready"}</span>
                      </span>
                      <bdi
                        className={cn(
                          "min-w-0 flex-1 truncate text-left font-semibold",
                          displayNameClass(p.username, p.cfRating, p.titleColor)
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
                    <li key={i} className="flex h-9 items-center gap-2 text-sm text-gray-500 dark:text-zinc-400">
                      <span className="h-5 w-5 rounded-full border border-dashed border-gray-400/70" aria-hidden="true" />
                      Free place
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-600 dark:text-zinc-300" aria-live="polite">
            {busy === "start" || (busy === "ready" && full)
              ? "Picking problems nobody has solved…"
              : !me
                ? "Pick a team to join."
                : allReady
                  ? duel.isHost
                    ? "Everyone here is ready. Start now or wait for more players."
                    : "Everyone here is ready. The host can start."
                  : !me.ready
                    ? "Press ready when you are set."
                    : duel.startBlock}
          </p>
          {me && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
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
                disabled={busy !== null}
                className="font-bold"
                onClick={() => act({ action: "ready", ready: !me.ready })}
              >
                {me.ready ? "Not ready" : "Ready"}
              </Button>
              {duel.isHost && allReady && (
                <Button variant="primaryBlue" className="font-bold" disabled={busy !== null} onClick={() => act({ action: "start" })}>
                  {busy === "start" && <Loader2 className="h-4 w-4 animate-spin" />}
                  Start
                </Button>
              )}
            </div>
          )}
        </div>
      </Panel>
    </>
  );
}
