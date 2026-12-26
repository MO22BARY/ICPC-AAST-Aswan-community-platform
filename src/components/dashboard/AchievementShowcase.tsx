// src/components/dashboard/AchievementShowcase.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Download, Lock, Palette, Sparkles, X } from "lucide-react";
import { type AchievementBadge } from "@/lib/achievements";
import { AchievementMedallion } from "@/components/dashboard/AchievementMedallion";
import { cn } from "@/lib/utils";
import { COMMUNITY } from "@/config/community";

type CardFinishId = "frost" | "arctic" | "gold" | "obsidian";

interface CardFinish {
  id: CardFinishId;
  label: string;
  cardClass: string;
  textPrimary: string;
  textSecondary: string;
  dividerClass: string;
  signatureClass: string;
  canvasBgTop: string;
  canvasBgBottom: string;
  canvasBorder: string;
  canvasTextPrimary: string;
  canvasTextSecondary: string;
  canvasAccent: string;
}

const CARD_FINISHES: CardFinish[] = [
  {
    id: "frost",
    label: "Frost White",
    cardClass:
      "border-slate-200/90 bg-gradient-to-b from-[#ffffff] via-[#f7fafc] to-[#edf3f8] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.22)]",
    textPrimary: "text-slate-900",
    textSecondary: "text-slate-500",
    dividerClass: "border-slate-200/90",
    signatureClass: "text-teal-700",
    canvasBgTop: "#ffffff",
    canvasBgBottom: "#edf3f8",
    canvasBorder: "#cbd5e1",
    canvasTextPrimary: "#0f172a",
    canvasTextSecondary: "#64748b",
    canvasAccent: "#0f766e",
  },
  {
    id: "arctic",
    label: "Arctic Glass",
    cardClass:
      "border-cyan-200/60 bg-gradient-to-b from-[#102b47] via-[#0b2038] to-[#071526] shadow-[0_24px_60px_-12px_rgba(6,182,212,0.35)]",
    textPrimary: "text-cyan-50",
    textSecondary: "text-cyan-200/70",
    dividerClass: "border-cyan-300/20",
    signatureClass: "text-cyan-300",
    canvasBgTop: "#102b47",
    canvasBgBottom: "#071526",
    canvasBorder: "#67e8f9",
    canvasTextPrimary: "#ecfeff",
    canvasTextSecondary: "#a5f3fc",
    canvasAccent: "#38bdf8",
  },
  {
    id: "gold",
    label: "Gold Foil",
    cardClass:
      "border-amber-300/80 bg-gradient-to-b from-[#fffbeb] via-[#fef3c7] to-[#fde68a] shadow-[0_24px_60px_-12px_rgba(217,119,6,0.35)]",
    textPrimary: "text-amber-950",
    textSecondary: "text-amber-800/75",
    dividerClass: "border-amber-400/40",
    signatureClass: "text-amber-700",
    canvasBgTop: "#fffbeb",
    canvasBgBottom: "#fde68a",
    canvasBorder: "#f59e0b",
    canvasTextPrimary: "#451a03",
    canvasTextSecondary: "#92400e",
    canvasAccent: "#b45309",
  },
  {
    id: "obsidian",
    label: "Obsidian",
    cardClass:
      "border-zinc-700/90 bg-gradient-to-b from-[#1f2430] via-[#141821] to-[#0a0d12] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)]",
    textPrimary: "text-zinc-50",
    textSecondary: "text-zinc-400",
    dividerClass: "border-zinc-700/70",
    signatureClass: "text-amber-300",
    canvasBgTop: "#1f2430",
    canvasBgBottom: "#0a0d12",
    canvasBorder: "#52525b",
    canvasTextPrimary: "#fafafa",
    canvasTextSecondary: "#a1a1aa",
    canvasAccent: "#fcd34d",
  },
];

export interface AchievementShowcaseProps {
  username: string;
  /** Earned badges shown directly on the profile header. */
  earnedBadges: AchievementBadge[];
  /** Full catalog (earned + locked with progress), used in the owner's Stickers drawer. */
  catalog?: AchievementBadge[];
  /** True on the signed-in owner's /trainee dashboard (enables the Stickers button). */
  canEdit: boolean;
}

export function AchievementShowcase({
  username,
  earnedBadges,
  catalog,
  canEdit,
}: AchievementShowcaseProps) {
  const [selectedBadge, setSelectedBadge] = useState<AchievementBadge | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [finishIdx, setFinishIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const medallionContainerRef = useRef<HTMLDivElement>(null);
  const finish = CARD_FINISHES[finishIdx];
  const fullCatalog = catalog && catalog.length > 0 ? catalog : earnedBadges;

  // Close modals on Escape
  useEffect(() => {
    if (!selectedBadge && !drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (selectedBadge) setSelectedBadge(null);
        else setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedBadge, drawerOpen]);

  const handleCopyLink = useCallback(async () => {
    try {
      const url = `${window.location.origin}/profile/${encodeURIComponent(username)}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }, [username]);

  const handleDownloadPng = useCallback(async () => {
    if (!selectedBadge || !medallionContainerRef.current || exporting) return;
    setExporting(true);
    try {
      const svgEl = medallionContainerRef.current.querySelector("svg");
      if (!svgEl) return;

      const svgXml = new XMLSerializer().serializeToString(svgEl);
      const svgBlob = new Blob([svgXml], { type: "image/svg+xml;charset=utf-8" });
      const svgUrl = URL.createObjectURL(svgBlob);

      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to rasterize badge SVG"));
        img.src = svgUrl;
      });

      const W = 720;
      const H = 980;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Rounded card background
      const R = 44;
      ctx.beginPath();
      ctx.moveTo(R, 0);
      ctx.lineTo(W - R, 0);
      ctx.quadraticCurveTo(W, 0, W, R);
      ctx.lineTo(W, H - R);
      ctx.quadraticCurveTo(W, H, W - R, H);
      ctx.lineTo(R, H);
      ctx.quadraticCurveTo(0, H, 0, H - R);
      ctx.lineTo(0, R);
      ctx.quadraticCurveTo(0, 0, R, 0);
      ctx.closePath();
      ctx.clip();

      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, finish.canvasBgTop);
      bgGrad.addColorStop(1, finish.canvasBgBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle hairline texture
      ctx.strokeStyle =
        finish.id === "frost" || finish.id === "gold"
          ? "rgba(15, 23, 42, 0.03)"
          : "rgba(255, 255, 255, 0.035)";
      ctx.lineWidth = 1;
      for (let y = 12; y < H; y += 10) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Draw sculpted SVG medallion
      const badgeSize = 420;
      ctx.drawImage(img, (W - badgeSize) / 2, 95, badgeSize, badgeSize);
      URL.revokeObjectURL(svgUrl);

      // Badge label & handle
      ctx.fillStyle = finish.canvasTextPrimary;
      ctx.font = "800 38px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText(selectedBadge.label, 58, 635, W - 116);

      ctx.fillStyle = finish.canvasTextSecondary;
      ctx.font = "600 28px ui-monospace, monospace";
      ctx.fillText(`@${username}`, 58, 688, W - 116);

      ctx.font = "700 24px ui-monospace, monospace";
      ctx.fillStyle = finish.canvasAccent;
      ctx.fillText(selectedBadge.milestone, 58, 742, W - 116);

      // Footer divider
      ctx.strokeStyle = finish.canvasBorder;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(58, 845);
      ctx.lineTo(W - 58, 845);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Footer time + signature
      ctx.fillStyle = finish.canvasTextSecondary;
      ctx.font = "600 22px ui-monospace, monospace";
      const dateStr = selectedBadge.earnedOn
        ? `Time: ${selectedBadge.earnedOn.replace(/-/g, "/")}`
        : "Winter Camp 2027";
      ctx.fillText(dateStr, 58, 906);

      ctx.fillStyle = finish.canvasAccent;
      ctx.font = "italic 800 30px Georgia, serif";
      ctx.textAlign = "right";
      ctx.fillText(COMMUNITY.shortName, W - 58, 908);
      ctx.textAlign = "left";

      // Crisp outer border
      ctx.strokeStyle = finish.canvasBorder;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);

      const pngUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = pngUrl;
      a.download = `achievement-${username}-${selectedBadge.id}.png`;
      a.click();
    } finally {
      setExporting(false);
    }
  }, [selectedBadge, finish, username, exporting]);

  if (earnedBadges.length === 0 && !canEdit) {
    return null;
  }

  return (
    <>
      {/* Floating Collectible Medallion Shelf */}
      <div
        aria-label="Collectible achievements"
        className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-gray-200/70 pt-3 dark:border-zinc-800/80"
      >
        {earnedBadges.map((badge) => (
          <button
            key={badge.id}
            type="button"
            onClick={() => setSelectedBadge(badge)}
            title={`${badge.label} — Click to inspect collectible card`}
            className="group relative flex items-center justify-center rounded-full p-0.5 transition-transform duration-200 hover:-translate-y-1 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
          >
            <AchievementMedallion badge={badge} size={46} />
          </button>
        ))}

        {canEdit && (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-gray-300/80 bg-white/80 px-3 py-1.5 text-[11px] font-bold text-gray-700 shadow-sm backdrop-blur-sm transition-all hover:border-sky-400 hover:text-sky-700 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:border-cyan-400/60 dark:hover:text-cyan-200 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" aria-hidden="true" />
            <span>Stickers</span>
            <span className="rounded-full bg-gray-100 px-1.5 py-0.2 font-mono text-[10px] text-gray-600 dark:bg-zinc-700 dark:text-zinc-200">
              {earnedBadges.length}/{fullCatalog.length}
            </span>
          </button>
        )}
      </div>

      {/* Owner Trophy Drawer (Earned + Locked Silhouettes with Progress) */}
      {drawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Achievement stickers collection"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-md"
            onClick={() => setDrawerOpen(false)}
          >
          <div
            className="winter-popover relative max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 pb-3 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
                  Collectible Stickers
                </h2>
                <p className="text-xs text-gray-500 dark:text-zinc-400">
                  {earnedBadges.length} of {fullCatalog.length} unlocked — click any earned sticker to inspect or download its card.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close stickers collection"
                className="rounded-full p-1.5 text-gray-500 dark:text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {fullCatalog.map((badge) => (
                <button
                  key={badge.id}
                  type="button"
                  disabled={!badge.earned}
                  onClick={() => {
                    if (!badge.earned) return;
                    setDrawerOpen(false);
                    setSelectedBadge(badge);
                  }}
                  className={cn(
                    "flex items-center gap-3.5 rounded-xl border p-3 text-left transition-all",
                    badge.earned
                      ? "cursor-pointer border-gray-200 bg-white hover:-translate-y-0.5 hover:border-sky-400/70 hover:shadow-md dark:border-zinc-700/80 dark:bg-zinc-800/50 dark:hover:border-cyan-400/60"
                      : "cursor-default border-dashed border-gray-200 bg-gray-50/70 opacity-75 dark:border-zinc-800 dark:bg-zinc-900/40"
                  )}
                >
                  <div className="relative shrink-0">
                    <AchievementMedallion badge={badge} size={58} locked={!badge.earned} />
                    {!badge.earned && (
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
                        <Lock className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-gray-900 dark:text-gray-100">
                        {badge.label}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] font-semibold text-sky-700 dark:text-cyan-300">
                        {badge.milestone}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-[11px] leading-snug text-gray-500 dark:text-zinc-400">
                      {badge.description}
                    </p>
                    {!badge.earned && badge.progress && (
                      <div className="pt-1">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-sky-500"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round((badge.progress.current / badge.progress.target) * 100)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Qoder-Style 3D Collectible Certificate Card Modal */}
      {selectedBadge &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedBadge.label} collectible card`}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-lg"
            onClick={() => setSelectedBadge(null)}
          >
          <div
            className="winter-popover relative grid w-full max-w-3xl grid-cols-1 items-center gap-8 rounded-3xl border border-white/25 bg-white/95 p-6 shadow-2xl backdrop-blur-xl dark:border-cyan-200/25 dark:bg-[#091a2d]/95 sm:p-10 md:grid-cols-[290px_1fr]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedBadge(null)}
              aria-label="Close collectible card"
              className="absolute right-4 top-4 rounded-full p-2 text-gray-500 dark:text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Left Column: Physical 3D Tilt Collectible Card */}
            <div className="mx-auto w-full max-w-[280px]" style={{ perspective: "900px" }}>
              <div
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const px = (e.clientX - rect.left) / rect.width;
                  const py = (e.clientY - rect.top) / rect.height;
                  setTilt({
                    rx: (0.5 - py) * 14,
                    ry: (px - 0.5) * 16,
                    gx: Math.round(px * 100),
                    gy: Math.round(py * 100),
                    active: true,
                  });
                }}
                onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })}
                style={{
                  transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                  transition: tilt.active ? "transform 80ms ease-out" : "transform 350ms ease",
                }}
                className={cn(
                  "relative overflow-hidden rounded-2xl border p-5 select-none",
                  finish.cardClass
                )}
              >
                {/* Micro-line matte foil texture */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-35"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(148,163,184,0.14) 3px, rgba(148,163,184,0.14) 4px)",
                  }}
                />
                {/* Interactive holographic sheen following pointer */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 transition-opacity duration-200"
                  style={{
                    opacity: tilt.active ? 0.55 : 0.18,
                    background: `radial-gradient(circle 180px at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.55), rgba(56,189,248,0.16) 45%, transparent 72%)`,
                  }}
                />

                {/* Medallion */}
                <div
                  ref={medallionContainerRef}
                  className="relative flex items-center justify-center py-4"
                >
                  <AchievementMedallion badge={selectedBadge} size={172} />
                </div>

                {/* Card identity */}
                <div className="relative mt-2 space-y-0.5">
                  <p className={cn("truncate text-sm font-extrabold tracking-tight", finish.textPrimary)}>
                    @{username}
                  </p>
                  <p className={cn("font-mono text-xs font-semibold", finish.textSecondary)}>
                    {selectedBadge.milestone}
                  </p>
                </div>

                {/* Card footer with date + signature */}
                <div
                  className={cn(
                    "relative mt-4 flex items-center justify-between border-t pt-3",
                    finish.dividerClass
                  )}
                >
                  <span className={cn("font-mono text-[10px]", finish.textSecondary)}>
                    {selectedBadge.earnedOn
                      ? `Time: ${selectedBadge.earnedOn.replace(/-/g, "/")}`
                      : "Winter Camp '27"}
                  </span>
                  <span className={cn("font-serif text-sm font-bold italic", finish.signatureClass)}>
                    {COMMUNITY.shortName}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Editorial Title, Real Metadata & Circular Actions */}
            <div className="space-y-5">
              <div className="space-y-2">
                <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-sky-600 dark:text-cyan-300">
                  {COMMUNITY.name} • Collectible
                </p>
                <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
                  {selectedBadge.label}
                </h2>
                <p className="text-sm leading-relaxed text-gray-600 dark:text-zinc-300">
                  {selectedBadge.tagline}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 border-y border-gray-200/80 py-3.5 dark:border-zinc-800">
                <div>
                  <p className="text-[11px] font-semibold text-gray-500 dark:text-zinc-400">
                    Earned on
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-gray-900 dark:text-zinc-100">
                    {selectedBadge.earnedOn ?? "Winter Camp '27"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-gray-500 dark:text-zinc-400">
                    Milestone
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-gray-900 dark:text-zinc-100">
                    {selectedBadge.milestone}
                  </p>
                </div>
              </div>

              {/* Action buttons (matching Qoder circular dark icon buttons) */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  title="Copy profile link"
                  aria-label="Copy profile link"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-900 text-white shadow-md transition-transform hover:scale-105 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-cyan-100 cursor-pointer"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-400 dark:text-emerald-600" /> : <Copy className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={exporting}
                  title="Download PNG collectible card"
                  aria-label="Download PNG collectible card"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-900 text-white shadow-md transition-transform hover:scale-105 hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-cyan-100 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setFinishIdx((i) => (i + 1) % CARD_FINISHES.length)}
                  title={`Card finish: ${finish.label} (click to switch)`}
                  aria-label="Switch card finish"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-900 text-white shadow-md transition-transform hover:scale-105 hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-cyan-100 cursor-pointer"
                >
                  <Palette className="h-4 w-4" />
                </button>

                <span className="ml-1 font-mono text-[11px] font-semibold text-gray-500 dark:text-zinc-400">
                  {copied ? "Link copied!" : `Finish: ${finish.label}`}
                </span>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
