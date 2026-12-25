// src/components/dashboard/AdminSeasonSettingsManager.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Snowflake } from "lucide-react";
import { SectionHeader } from "@/components/layout/section-header";
import { SettingsPanel } from "@/components/layout/settings-list";
import { StatusPill } from "@/components/data-display/status-pill";
import { FormField } from "@/components/forms/form-field";
import { Toast } from "@/components/feedback/toast";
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
    <SettingsPanel>
      <SectionHeader
        icon={Snowflake}
        title="Winter Camp season"
        subtitle="XP from this day on counts for Winter Camp. Older XP stays in the Previous Scoreboard."
        actions={
          !loading && (
            <StatusPill color={savedDate ? "emerald" : "neutral"}>
              {savedDate ? `Since ${savedDate}` : "Not started"}
            </StatusPill>
          )
        }
      />

      {feedback && (
        <Toast
          variant={feedback.ok ? "success" : "error"}
          onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Toast>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <FormField
          label="Start date (Cairo midnight)"
          htmlFor="winter-camp-start-date"
          className="flex-1 text-xs sm:max-w-xs"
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
            Today
          </Button>
          <Button
            type="button"
            variant="primaryBlue"
            size="sm"
            disabled={loading || saving || !dateValue}
            onClick={() => saveSeasonDate(dateValue)}
            className="gap-1.5 text-xs font-bold"
          >
            {saving ? "Saving..." : "Save date"}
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
              Clear
            </Button>
          )}
        </div>
      </div>
    </SettingsPanel>
  );
}
