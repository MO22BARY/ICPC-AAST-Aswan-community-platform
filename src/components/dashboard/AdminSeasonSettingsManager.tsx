// src/components/dashboard/AdminSeasonSettingsManager.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, RotateCcw, Save, Snowflake } from "lucide-react";
import { SectionHeader } from "@/components/layout/section-header";
import { FormField } from "@/components/forms/form-field";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cairoDateString } from "@/lib/server-time";

/**
 * Admin-only configuration for the Winter Camp scoreboard start date.
 * XP earned on/after this Cairo date appears on the Winter Camp scoreboard;
 * everything before it stays frozen on the Previous Scoreboard (nothing is deleted).
 */
export function AdminSeasonSettingsManager() {
  const router = useRouter();
  const [dateValue, setDateValue] = useState("");
  const [savedDate, setSavedDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/season", { cache: "no-store" })
      .then((res) => (res.ok ? res.json().catch(() => ({})) : {}))
      .then((data: { winterCampStartDate?: unknown }) => {
        if (cancelled) return;
        const current = typeof data.winterCampStartDate === "string" ? data.winterCampStartDate : null;
        setSavedDate(current);
        setDateValue(current ?? "");
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function saveSeasonDate(nextDate: string | null) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings/season", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ winterCampStartDate: nextDate }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          text: typeof data.error === "string" ? data.error : "Could not save Winter Camp date.",
          ok: false,
        });
        return;
      }
      const persisted = data.winterCampStartDate ?? null;
      setSavedDate(persisted);
      setDateValue(persisted ?? "");
      setFeedback({
        text: persisted
          ? `Winter Camp scoreboard now starts on ${persisted} (Cairo midnight). Earlier XP is preserved in Previous Scoreboard.`
          : "Winter Camp cutoff cleared — the scoreboard now shows all-time XP.",
        ok: true,
      });
      router.refresh();
    } catch {
      setFeedback({ text: "Could not reach the server. Please try again.", ok: false });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 font-sans dark:border-zinc-800 dark:bg-zinc-900">
      <SectionHeader
        icon={Snowflake}
        title="Winter Camp Scoreboard Season"
        actions={
          <span className="font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-300">
            {savedDate ? `Active since ${savedDate}` : "Not started"}
          </span>
        }
      />

      <p className="text-xs text-gray-600 dark:text-gray-400">
        Set the Cairo start date for the <strong>Winter Camp</strong> scoreboard. XP earned on or
        after this date counts toward Winter Camp; all earlier XP stays safely preserved in{" "}
        <strong>Previous Scoreboard</strong> (nothing is deleted).
      </p>

      {feedback && (
        <AlertBanner
          variant={feedback.ok ? "success" : "error"}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.text}
        </AlertBanner>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <FormField
          label="Winter Camp start date (Cairo midnight)"
          htmlFor="winter-camp-start-date"
          labelClassName="text-[11px] font-bold text-gray-500 dark:text-gray-400"
          className="flex-1 max-w-xs"
        >
          <Input
            id="winter-camp-start-date"
            type="date"
            value={dateValue}
            disabled={loading || saving}
            onChange={(e) => setDateValue(e.target.value)}
            className="font-mono text-xs"
          />
        </FormField>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading || saving}
            onClick={() => setDateValue(cairoDateString())}
            className="gap-1.5 text-xs font-semibold"
          >
            <Calendar className="h-3.5 w-3.5" />
            Set Today
          </Button>
          <Button
            type="button"
            variant="primaryBlue"
            size="sm"
            disabled={loading || saving || !dateValue}
            onClick={() => saveSeasonDate(dateValue)}
            className="gap-1.5 text-xs font-bold"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Season Date"}
          </Button>
          {savedDate && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={loading || saving}
              onClick={() => saveSeasonDate(null)}
              className="gap-1.5 text-xs text-gray-500 hover:text-red-600 dark:text-gray-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear Cutoff
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
