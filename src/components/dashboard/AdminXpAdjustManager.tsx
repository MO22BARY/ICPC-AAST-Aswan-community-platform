// src/components/dashboard/AdminXpAdjustManager.tsx
"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Coins, Loader2 } from "lucide-react";
import { SectionHeader } from "@/components/layout/section-header";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
 * The server writes it as a MANUAL_ADJUSTMENT ledger row, never onto totalXp.
 */
export function AdminXpAdjustManager({ trainees }: { trainees: XpTraineeRecord[] }) {
  const router = useRouter();
  const sorted = useMemo(
    () => [...trainees].sort((a, b) => a.name.localeCompare(b.name)),
    [trainees]
  );

  const [userId, setUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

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
        const message =
          typeof data.error === "string" ? data.error : `${selected.name}'s XP could not be adjusted.`;
        setFeedback({ msg: message, tone: "error" });
        return;
      }
      setAmount("");
      setReason("");
      setFeedback({
        msg: `${selected.name}: ${delta > 0 ? "+" : ""}${delta} XP — new total ${Number(data.totalXp).toLocaleString()} XP.`,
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
    <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <SectionHeader icon={Coins} title="Adjust a trainee's XP" />

      <p className="text-xs text-gray-500 dark:text-gray-400">
        Use this for what the sync cannot see — a paper solution, a reverted mis-tick. Every change
        is recorded in the XP ledger with your name and the reason.
      </p>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField label="Trainee" labelClassName="text-[11px] font-bold text-gray-500 dark:text-gray-400">
            <Select value={userId} onValueChange={setUserId} disabled={isSaving}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Choose a trainee" />
              </SelectTrigger>
              <SelectContent>
                {sorted.map((trainee) => (
                  <SelectItem key={trainee.id} value={trainee.id}>
                    {trainee.name}
                    {trainee.cfHandle ? ` (@${trainee.cfHandle})` : ""} — {trainee.totalXp.toLocaleString()} XP
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField label="XP change" labelClassName="text-[11px] font-bold text-gray-500 dark:text-gray-400">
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

          <FormField label="Reason" labelClassName="text-[11px] font-bold text-gray-500 dark:text-gray-400">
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
              ? `${selected.name} • ${selected.group} • ${selected.totalXp.toLocaleString()} XP now`
              : `Limit: ${MAX_ADJUSTMENT} XP per adjustment`}
          </span>
          <Button
            type="submit"
            variant="primaryBlue"
            size="sm"
            disabled={isSaving || !selected}
            className="h-8 gap-1.5 px-4 text-xs font-bold"
          >
            {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Coins className="h-3.5 w-3.5" />}
            <span>Apply change</span>
          </Button>
        </div>
      </form>

      {feedback && (
        <AlertBanner
          variant={feedback.tone}
          onDismiss={() => setFeedback(null)}
          className={
            feedback.tone === "success"
              ? "rounded-lg border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
              : "rounded-lg"
          }
        >
          {feedback.msg}
        </AlertBanner>
      )}
    </section>
  );
}
