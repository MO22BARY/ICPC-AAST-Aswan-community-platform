// src/components/dashboard/AdminXpAdjustManager.tsx
"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Coins, Loader2 } from "lucide-react";
import { SectionHeader } from "@/components/layout/section-header";
import { SettingsPanel } from "@/components/layout/settings-list";
import { XpHistory } from "@/components/dashboard/XpHistory";
import { Toast } from "@/components/feedback/toast";
import { FormField } from "@/components/forms/form-field";
import { TraineePicker } from "@/components/forms/trainee-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiErrorMessage } from "@/lib/api-error";

export interface XpTraineeRecord {
  id: string;
  name: string;
  cfHandle: string;
  group: string;
  totalXp: number;
}

const MAX_ADJUSTMENT = 1000;

/**
 * Manual XP correction for one trainee — the escape hatch for anything the
 * sync and the tick sheet cannot know (a paper solution, a reverted mis-tick).
 * The server writes it as a MANUAL_ADJUSTMENT ledger row, never onto totalXp, and
 * refuses the viewer's own account, so `trainees` comes without it.
 */
export function AdminXpAdjustManager({ trainees }: { trainees: XpTraineeRecord[] }) {
  const router = useRouter();
  const sorted = useMemo(
    () => [...trainees].sort((a, b) => a.name.localeCompare(b.name)),
    [trainees]
  );
  const pickerOptions = useMemo(
    () => sorted.map((t) => ({ ...t, detail: `${t.totalXp.toLocaleString("en")} XP` })),
    [sorted]
  );

  const [userId, setUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  // A saved change shows up in the history under the form.
  const [saves, setSaves] = useState(0);

  const selected = sorted.find((t) => t.id === userId) || null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) {
      setFeedback({ msg: "Choose the trainee to adjust.", tone: "error" });
      return;
    }

    const delta = Number(amount);
    if (!Number.isInteger(delta) || delta === 0) {
      setFeedback({ msg: "Enter a whole XP change, positive to add or negative to take away.", tone: "error" });
      return;
    }
    if (Math.abs(delta) > MAX_ADJUSTMENT) {
      setFeedback({ msg: `One adjustment is limited to ${MAX_ADJUSTMENT} XP.`, tone: "error" });
      return;
    }
    if (reason.trim().length < 3) {
      setFeedback({ msg: "Give a reason — it is stored in the XP ledger.", tone: "error" });
      return;
    }

    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/users/${selected.id}/xp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: delta, reason: reason.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          msg: apiErrorMessage(data, `${selected.name}'s XP could not be adjusted.`),
          tone: "error",
        });
        return;
      }
      setAmount("");
      setReason("");
      setSaves((count) => count + 1);
      setFeedback({
        msg: `${selected.name}: ${delta > 0 ? "+" : ""}${delta} XP — new total ${Number(data.totalXp).toLocaleString("en")} XP.`,
        tone: "success",
      });
      router.refresh();
    } catch {
      setFeedback({ msg: "Network error — the adjustment was not saved.", tone: "error" });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <SettingsPanel>
      <SectionHeader
        icon={Coins}
        title="Adjust XP"
        subtitle="For what the sync cannot see. Every change is kept in the ledger with your name."
      />

      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <FormField label="Trainee">
          <TraineePicker
            trainees={pickerOptions}
            value={userId}
            onChange={setUserId}
            disabled={isSaving}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="XP change">
            <Input
              type="number"
              inputMode="numeric"
              step={1}
              min={-MAX_ADJUSTMENT}
              max={MAX_ADJUSTMENT}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="e.g. 20 or -10"
              disabled={isSaving}
              className="h-9 font-mono text-xs"
            />
          </FormField>

          <FormField label="Reason">
            <Input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Solved the bonus problem on paper"
              maxLength={200}
              disabled={isSaving}
              className="h-9 text-xs"
            />
          </FormField>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            {selected
              ? `${selected.name} • ${selected.group} • ${selected.totalXp.toLocaleString("en")} XP now`
              : `Up to ${MAX_ADJUSTMENT} XP at a time`}
          </span>
          <Button
            type="submit"
            variant="primaryBlue"
            size="sm"
            disabled={isSaving || !selected}
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Apply change</span>
          </Button>
        </div>
      </form>

      {selected && (
        <div className="border-t border-gray-200 pt-4 dark:border-zinc-800">
          <h3 className="mb-1 text-sm font-bold text-gray-900 dark:text-gray-100">Recent XP</h3>
          <XpHistory key={`${selected.id}:${saves}`} userId={selected.id} />
        </div>
      )}

      {feedback && (
        <Toast
          variant={feedback.tone}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.msg}
        </Toast>
      )}
    </SettingsPanel>
  );
}
