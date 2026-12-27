// src/components/dashboard/AdminSeasonSettingsManager.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Snowflake } from "lucide-react";
import { SectionHeader } from "@/components/layout/section-header";
import { SettingsPanel } from "@/components/layout/settings-list";
import { StatusPill } from "@/components/data-display/status-pill";
import { FormField } from "@/components/forms/form-field";
import { LoadFailed } from "@/components/feedback/load-failed";
import { Toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { COMMUNITY } from "@/config/community";
import { useApi } from "@/hooks/use-api";
import { apiErrorMessage } from "@/lib/api-error";
import { cairoDateString } from "@/lib/server-time";

const { name: CAMP, previous: PREVIOUS } = COMMUNITY.season;

/**
 * The day the running season starts. XP from that Cairo date on counts for it; everything
 * before stays in the previous season's standings (nothing is deleted).
 */
export function AdminSeasonSettingsManager() {
  const router = useRouter();
  const { data, setData, failed, refetch } = useApi<{ winterCampStartDate: string | null }>(
    "/api/settings/season"
  );
  /** The day in the box once it differs from the saved one. */
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const loading = data === null;
  const savedDate = data?.winterCampStartDate ?? null;
  const dateValue = draft ?? savedDate ?? "";

  async function saveSeasonDate(nextDate: string | null) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings/season", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ winterCampStartDate: nextDate }),
      });
      const answer = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ text: apiErrorMessage(answer, `The ${CAMP} date could not be saved.`), ok: false });
        return;
      }
      setData({ winterCampStartDate: nextDate });
      setDraft(null);
      setFeedback({
        text: nextDate
          ? `${CAMP} now starts on ${nextDate} (Cairo midnight). Earlier XP stays in ${PREVIOUS}.`
          : "The start date is cleared. The scoreboard now shows all-time XP.",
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
        title={`${CAMP} season`}
        subtitle={`XP from this day on counts for ${CAMP}. Older XP stays in ${PREVIOUS}.`}
        actions={
          !loading && (
            <StatusPill color={savedDate ? "emerald" : "neutral"}>
              {savedDate
                ? `${savedDate <= cairoDateString() ? "Since" : "Starts"} ${savedDate}`
                : "No date set"}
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

      {failed && loading ? (
        <LoadFailed what="The start date" onRetry={refetch} className="p-2" />
      ) : (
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
              onChange={(e) => setDraft(e.target.value)}
              className="font-mono text-xs"
            />
          </FormField>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || saving}
              onClick={() => setDraft(cairoDateString())}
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
                className="gap-1.5 text-xs text-gray-500 hover:bg-red-50 hover:text-red-600 dark:text-gray-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
              >
                Clear
              </Button>
            )}
          </div>
        </div>
      )}
    </SettingsPanel>
  );
}
