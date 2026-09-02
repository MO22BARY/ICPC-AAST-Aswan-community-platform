// src/components/dashboard/ConsistencyHeatmap.tsx
"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * Lightweight GitHub-style contribution heatmap.
 * `activityByDate` maps "YYYY-MM-DD" -> number of accepted solves that day.
 */
export function ConsistencyHeatmap({
  activityByDate,
  weeks = 20,
}: {
  activityByDate: Record<string, number>;
  weeks?: number;
}) {
  const today = new Date();
  const dayOfWeek = today.getDay(); // 0 = Sunday, 6 = Saturday
  const totalDays = (weeks - 1) * 7 + (dayOfWeek + 1);
  const days: { date: string; count: number }[] = [];

  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({ date: key, count: activityByDate[key] ?? 0 });
  }

  function intensityClass(count: number) {
    if (count === 0) return "bg-muted";
    if (count === 1) return "bg-emerald-200 dark:bg-emerald-900";
    if (count <= 3) return "bg-emerald-400 dark:bg-emerald-700";
    return "bg-emerald-600 dark:bg-emerald-500";
  }

  return (
    <Card className="bg-[#fffdf9]">
      <CardHeader>
        <CardTitle className="text-base">Solving Consistency</CardTitle>
      </CardHeader>
      <CardContent className="flex h-[260px] items-center overflow-x-auto">
        <div className="grid grid-flow-col gap-1" style={{ gridTemplateRows: "repeat(7, 1fr)" }}>
          {days.map((day) => (
            <div
              key={day.date}
              title={`${day.date}: ${day.count} solve(s)`}
              className={cn("h-3 w-3 rounded-sm", intensityClass(day.count))}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
