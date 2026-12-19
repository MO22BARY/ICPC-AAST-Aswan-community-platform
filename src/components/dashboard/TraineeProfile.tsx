// src/components/dashboard/TraineeProfile.tsx
"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  Flame,
  Globe,
  ImagePlus,
  Moon,
  Pencil,
  RefreshCw,
  Settings2,
  Shield,
  Sparkles,
  Star,
  Target,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { CfHandleLink } from "@/components/data-display/cf-handle-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImageCropDialog } from "@/components/dashboard/image-crop-dialog";
import {
  communityTitleFor,
  displayNameClass,
  titleColorClass,
  traineeTitleLabel,
} from "@/lib/community-title";
import { podiumFrameClass } from "@/lib/podium-frame";
import {
  type AchievementBadge,
  type BadgeIconKey,
  type BadgeTone,
  type SolveStreakSummary,
} from "@/lib/achievements";
import { isWinterTheme, useCFTheme } from "@/context/CodeforcesThemeContext";
import { cn } from "@/lib/utils";

const BADGE_TONES: Record<BadgeTone, string> = {
  gold: "border-amber-400/70 bg-amber-100/80 text-amber-800 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200",
  amber:
    "border-orange-300/80 bg-orange-50/90 text-orange-800 dark:border-orange-400/45 dark:bg-orange-500/15 dark:text-orange-200",
  emerald:
    "border-emerald-300/80 bg-emerald-50/90 text-emerald-800 dark:border-emerald-400/45 dark:bg-emerald-500/15 dark:text-emerald-200",
  sky: "border-sky-300/80 bg-sky-50/90 text-sky-800 dark:border-sky-400/45 dark:bg-sky-500/15 dark:text-sky-200",
  teal: "border-teal-300/80 bg-teal-50/90 text-teal-800 dark:border-teal-400/45 dark:bg-teal-500/15 dark:text-teal-200",
  violet:
    "border-violet-300/80 bg-violet-50/90 text-violet-800 dark:border-violet-400/45 dark:bg-violet-500/15 dark:text-violet-200",
  indigo:
    "border-indigo-300/80 bg-indigo-50/90 text-indigo-800 dark:border-indigo-400/45 dark:bg-indigo-500/15 dark:text-indigo-200",
  slate:
    "border-slate-300/80 bg-slate-100/90 text-slate-700 dark:border-slate-400/40 dark:bg-slate-500/15 dark:text-slate-200",
};

const BADGE_ICONS: Record<BadgeIconKey, typeof Trophy> = {
  flame: Flame,
  trophy: Trophy,
  check: CheckCircle2,
  zap: Zap,
  award: Award,
  shield: Shield,
  moon: Moon,
  sparkles: Sparkles,
  target: Target,
};

export interface TraineeProfileProps {
  username: string;
  fullName: string;
  /** The owner edits their own card; everyone else only reads it. */
  canEdit: boolean;
  /** Whether this account trains here, so the squad row only shows for a trainee. */
  isTrainee: boolean;
  /** The community role the owner assigned to this account — "V-lead", "Media", ... */
  communityTitle: string | null;
  /** A key from TITLE_COLOR_KEYS, or null to keep the rank tier colour. */
  titleColor: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  cfHandle: string | null;
  /** Only drives the rank tier colour — the number itself is not shown. */
  cfRating: number | null;
  cfAvatar: string | null;
  lastSyncedAt: string | null;
  totalXp: number;
  communityRank: number | null;
  solvesCount: number;
  groupName: string;
  levelLabel: string | null;
  memberSince: string;
  streak?: SolveStreakSummary;
  badges?: AchievementBadge[];
}

type Kind = "avatar" | "cover";

/** An image waiting for the owner to choose its visible part before upload.
 *  The aspect is the real frame: square for the avatar, the rendered strip for
 *  the cover, so the preview matches what the profile will show. */
interface PendingCrop {
  file: File;
  kind: Kind;
  aspect: number;
}

function readError(data: unknown, fallback: string): string {
  const error = (data as { error?: unknown })?.error;
  if (typeof error === "string") return error;
  const fieldErrors = (error as { fieldErrors?: Record<string, string[]> })?.fieldErrors;
  const first = fieldErrors && Object.values(fieldErrors).flat()[0];
  return first ?? fallback;
}

function ProfileRow({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Star;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-2 py-1">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-gray-400 dark:text-zinc-500" aria-hidden />
      <span className="text-gray-700 dark:text-gray-300">
        {label}:{" "}
        <span className="font-semibold text-gray-900 dark:text-gray-100">{children}</span>
      </span>
    </div>
  );
}

export function TraineeProfile(props: TraineeProfileProps) {
  const {
    username,
    fullName,
    canEdit,
    isTrainee,
    communityTitle,
    titleColor,
    avatarUrl,
    coverUrl,
    cfHandle,
    cfRating,
    cfAvatar,
    lastSyncedAt,
    totalXp,
    communityRank,
    solvesCount,
    groupName,
    levelLabel,
    memberSince,
    streak,
    badges,
  } = props;

  const router = useRouter();
  const { update } = useSession();
  const { theme } = useCFTheme();
  const winterActive = isWinterTheme(theme);
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingKind = useRef<Kind>("avatar");

  const coverRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<Kind | "name" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [crop, setCrop] = useState<PendingCrop | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(fullName);

  // The community role sits beside the username, in the colour the owner picked
  // for it; without one the name stands alone and keeps his tier colour.
  const nameClass = displayNameClass(username, cfRating, titleColor);
  const title = communityTitleFor(username, communityTitle);
  const titleClass = titleColorClass(titleColor) ?? nameClass;
  const podiumFrame = podiumFrameClass(communityRank);
  const shownAvatar = avatarUrl ?? cfAvatar;
  const isDefaultCfPlaceholder = Boolean(shownAvatar && /no-avatar/i.test(shownAvatar));
  // The Codeforces userpic CDN refuses hotlinked requests, and `no-avatar.jpg` is a stark
  // white square on dark glass — both degrade cleanly to a frosted monogram.
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const showAvatarImage =
    shownAvatar !== null && !isDefaultCfPlaceholder && shownAvatar !== failedAvatar;
  const avatarRef = useRef<HTMLImageElement>(null);
  const initials = fullName.trim().slice(0, 2).toUpperCase() || username.slice(0, 2).toUpperCase();

  // A server-rendered image that already failed fires `error` before hydration,
  // so the broken state has to be read from the element on mount too.
  useEffect(() => {
    const img = avatarRef.current;
    if (img && img.complete && img.naturalWidth === 0) setFailedAvatar(shownAvatar);
  }, [shownAvatar]);

  function openPicker(kind: Kind) {
    pendingKind.current = kind;
    setError(null);
    fileInput.current?.click();
  }

  /** The photo control is a `<label htmlFor>`, so the browser already forwards
   *  the click to the input — only the pending kind has to be recorded here. */
  function pickAvatar() {
    pendingKind.current = "avatar";
    setError(null);
  }

  async function uploadImage(image: Blob, kind: Kind, name: string) {
    setBusy(kind);
    setError(null);
    try {
      const body = new FormData();
      body.set("kind", kind);
      body.set("file", image, name);
      const res = await fetch("/api/users/me/profile", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(readError(data, "Upload failed. Please try again."));
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;

    const kind = pendingKind.current;

    // Re-encoding a GIF would drop its animation, so it is stored untouched.
    if (file.type === "image/gif") {
      void uploadImage(file, kind, `${kind}.gif`);
      return;
    }

    // Crop to the frame the profile actually shows: a square avatar, or the
    // cover strip as it renders on this screen. Client size, not the bounding
    // box — the 1px border is not part of the picture.
    const strip = coverRef.current;
    const rendered = strip && strip.clientHeight > 0 ? strip.clientWidth / strip.clientHeight : 0;
    setError(null);
    setCrop({
      file,
      kind,
      aspect: kind === "avatar" ? 1 : Math.min(8, Math.max(1.5, rendered || 4)),
    });
  }

  async function removeImage(kind: Kind) {
    setBusy(kind);
    setError(null);
    try {
      const res = await fetch(`/api/users/me/profile?kind=${kind}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(readError(data, "Could not remove the image."));
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function saveName() {
    setBusy("name");
    setError(null);
    try {
      const res = await fetch("/api/users/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: draftName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(readError(data, "Could not save the name."));
        return;
      }
      // The navbar reads the name from the JWT, so it needs an explicit refresh.
      await update({ name: data.name });
      setEditingName(false);
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="overflow-hidden rounded border border-gray-300 bg-white transition-colors duration-300 ease-in-out dark:border-zinc-700 dark:bg-zinc-900">
      {/* A cover is a wide strip, so a fixed height crops it by however wide the
       * viewer's screen happens to be — 128px on a big monitor left barely a quarter
       * of the picture. The band now grows with the viewport, from a phone's 160px
       * up to 320px, and the avatar still straddles the edge. */}
      <div
        ref={coverRef}
        className={cn(
          "h-[clamp(10rem,18vw,20rem)] bg-gray-100 bg-cover bg-center dark:bg-zinc-800",
          !coverUrl && winterActive && "border-b border-sky-200/60 dark:border-cyan-400/25"
        )}
        style={
          coverUrl
            ? { backgroundImage: `url("${coverUrl}")` }
            : winterActive
              ? {
                  backgroundImage:
                    theme === "arctic"
                      ? `linear-gradient(135deg, rgba(8, 22, 38, 0.72) 0%, rgba(16, 48, 72, 0.55) 55%, rgba(8, 17, 29, 0.82) 100%), url("/images/winter-camp-bg.jpg")`
                      : `linear-gradient(180deg, rgba(245, 240, 226, 0.12) 0%, rgba(220, 231, 236, 0.22) 100%), url("/images/winter-camp-bg.jpg")`,
                }
              : undefined
        }
        aria-hidden
      />

      <div className="flex flex-col gap-4 px-4 pb-4 sm:flex-row sm:items-start sm:gap-6 sm:px-6">
        <div className="relative z-10 -mt-10 flex shrink-0 flex-col items-center gap-2 sm:-mt-14">
          {showAvatarImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              ref={avatarRef}
              src={shownAvatar ?? undefined}
              alt={`${fullName}'s profile photo`}
              onError={() => setFailedAvatar(shownAvatar)}
              className={cn(
                "h-24 w-24 rounded border-4 border-white bg-gray-100 object-cover shadow-sm dark:border-zinc-900 dark:bg-zinc-800 sm:h-28 sm:w-28",
                podiumFrame
              )}
            />
          ) : (
            <div
              className={cn(
                "flex h-24 w-24 items-center justify-center rounded-xl border-4 border-white bg-gradient-to-br from-sky-100 via-slate-100 to-cyan-50 font-mono text-2xl font-bold text-sky-700 shadow-sm dark:border-zinc-900 dark:from-sky-950/90 dark:via-slate-900/90 dark:to-cyan-950/80 dark:text-cyan-200 sm:h-28 sm:w-28",
                podiumFrame
              )}
            >
              {initials}
            </div>
          )}
          {canEdit ? (
            <>
              <input
                id="trainee-profile-file"
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFile}
                className="peer sr-only"
              />
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold text-sky-700 dark:text-sky-400">
                <label
                  htmlFor="trainee-profile-file"
                  onClick={pickAvatar}
                  className="cursor-pointer rounded hover:underline peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sky-500"
                >
                  <ImagePlus className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />
                  Change photo
                </label>
                {avatarUrl && (
                  <>
                    <span className="text-gray-400">|</span>
                    <Button
                      variant="link"
                      disabled={busy !== null}
                      onClick={() => removeImage("avatar")}
                      className="h-auto p-0 text-[11px] font-bold text-gray-500 hover:text-red-600 dark:text-gray-400"
                    >
                      Remove
                    </Button>
                  </>
                )}
              </div>
            </>
          ) : null}
        </div>

        <div className="min-w-0 flex-1 space-y-1 pt-1">
          <h1 className={cn("text-2xl font-bold tracking-tight", nameClass)}>
            {username}
            {title ? (
              <span className={cn("whitespace-nowrap", titleClass)}> · {title}</span>
            ) : null}
          </h1>

          {canEdit && editingName ? (
            <div className="flex flex-wrap items-center gap-2 py-1">
              <Input
                autoFocus
                value={draftName}
                maxLength={60}
                onChange={(e) => setDraftName(e.target.value)}
                aria-label="Full name"
                className="h-auto max-w-xs border-gray-300 bg-white py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              />
              <Button size="sm" variant="primaryBlue" disabled={busy === "name"} onClick={saveName}>
                {busy === "name" ? "Saving..." : "Save"}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy === "name"}
                onClick={() => {
                  setDraftName(fullName);
                  setEditingName(false);
                }}
                className="text-gray-500 hover:bg-transparent hover:text-gray-900 dark:hover:bg-transparent dark:hover:text-gray-100"
              >
                <X className="mr-1 h-3.5 w-3.5" />
                Cancel
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 py-1">
              <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {fullName}
              </span>
              {canEdit ? (
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => {
                    setDraftName(fullName);
                    setEditingName(true);
                  }}
                  className="h-auto p-0 text-[11px] font-bold text-sky-700 dark:text-sky-400"
                >
                  <Pencil className="mr-1 inline h-3 w-3" />
                  Edit full name
                </Button>
              ) : null}
            </div>
          )}

        </div>

        <div className="shrink-0 space-y-2 pt-1 sm:w-44">
          {busy ? (
            <p className="text-[11px] text-gray-500 dark:text-gray-400">Saving…</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-0.5 px-4 pb-4 text-xs sm:px-6">
        <ProfileRow icon={Globe} label="Codeforces">
          {cfHandle ? (
            <CfHandleLink handle={cfHandle} className="text-sky-700 dark:text-sky-400" />
          ) : (
            <span className="font-normal text-gray-500 dark:text-gray-400">Not linked</span>
          )}
        </ProfileRow>

        <ProfileRow icon={Zap} label="Community XP">
          {totalXp.toLocaleString()} XP
          {communityRank !== null ? (
            <span className="font-normal text-gray-500 dark:text-gray-400">
              {" "}
              (rank #{communityRank})
            </span>
          ) : null}
        </ProfileRow>

        <ProfileRow icon={CheckCircle2} label="Problems solved">
          {solvesCount}
        </ProfileRow>

        {streak && (streak.currentStreak > 0 || streak.longestStreak > 0) ? (
          <ProfileRow icon={Flame} label="Solve streak">
            <span className="font-mono text-orange-600 dark:text-amber-300">
              {streak.currentStreak} {streak.currentStreak === 1 ? "day" : "days"}
            </span>
            {streak.longestStreak > streak.currentStreak ? (
              <span className="font-normal text-gray-500 dark:text-gray-400">
                {" "}
                (best {streak.longestStreak})
              </span>
            ) : null}
            {streak.solvedToday ? (
              <span className="ml-1.5 inline-flex items-center rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                Active today
              </span>
            ) : null}
          </ProfileRow>
        ) : null}

        {/* The squad row says where a trainee trains, so it only ever shows for
         *  one — a staff account that trains in no group has nothing to put here. */}
        {isTrainee ? (
          <div className="flex items-start gap-2 py-1">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-gray-400 dark:text-zinc-500" aria-hidden />
            <span className={cn("font-bold", nameClass)}>
              {traineeTitleLabel(groupName, levelLabel)}
            </span>
          </div>
        ) : null}


        <ProfileRow icon={CalendarClock} label="Registered">
          {memberSince}
        </ProfileRow>

        {lastSyncedAt ? (
          <div className="flex items-center gap-1.5 pt-1 text-[11px] text-gray-400 dark:text-gray-500">
            <RefreshCw className="h-3 w-3" aria-hidden />
            Handle last synced {lastSyncedAt}
          </div>
        ) : null}

        {badges && badges.length > 0 ? (
          <div
            aria-label="Achievements"
            className="flex flex-wrap items-center gap-1.5 border-t border-gray-200/70 pt-3 mt-2 dark:border-zinc-800/80"
          >
            {badges.map((badge) => {
              const Icon = BADGE_ICONS[badge.icon];
              return (
                <span
                  key={badge.id}
                  title={badge.description}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-tight transition-transform hover:-translate-y-0.5",
                    BADGE_TONES[badge.tone]
                  )}
                >
                  <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{badge.label}</span>
                </span>
              );
            })}
          </div>
        ) : null}

        {canEdit ? (
          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs font-bold">
            <Link
              href="/settings"
              className="cf-nav-tab flex items-center gap-1 text-sky-700 hover:underline dark:text-sky-400"
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden />
              Change settings
            </Link>
            <span className="text-gray-400">|</span>
            <Button
              variant="link"
              disabled={busy !== null}
              onClick={() => openPicker("cover")}
              className="h-auto p-0 text-xs font-bold text-sky-700 dark:text-sky-400"
            >
              <ImagePlus className="mr-1 h-3.5 w-3.5" />
              {coverUrl ? "Change background" : "Add background"}
            </Button>
            {coverUrl ? (
              <>
                <span className="text-gray-400">|</span>
                <Button
                  variant="link"
                  disabled={busy !== null}
                  onClick={() => removeImage("cover")}
                  className="h-auto p-0 text-xs font-bold text-gray-500 hover:text-red-600 dark:text-gray-400"
                >
                  Remove background
                </Button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="px-4 pb-4 sm:px-6">
          <AlertBanner variant="error">{error}</AlertBanner>
        </div>
      ) : null}

      {crop ? (
        <ImageCropDialog
          file={crop.file}
          aspect={crop.aspect}
          title={crop.kind === "avatar" ? "Crop profile photo" : "Crop background"}
          outputWidth={crop.kind === "avatar" ? 512 : 1600}
          busy={busy !== null}
          onCancel={() => setCrop(null)}
          onConfirm={(blob) => {
            const kind = crop.kind;
            setCrop(null);
            void uploadImage(blob, kind, kind === "avatar" ? "avatar.jpg" : "cover.jpg");
          }}
        />
      ) : null}
    </section>
  );
}
