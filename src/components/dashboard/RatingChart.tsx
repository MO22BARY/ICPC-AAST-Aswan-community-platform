// src/components/dashboard/RatingChart.tsx
"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface RatingPoint {
  date: string; // formatted label
  rating: number;
}

export function RatingChart({ data }: { data: RatingPoint[] }) {
  return (
    <Card className="bg-[#fffdf9]">
      <CardHeader>
        <CardTitle className="text-base">Codeforces Rating Progress</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No solved problems synced yet. Link your Codeforces handle to start tracking.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="date" fontSize={12} minTickGap={25} />
              <YAxis fontSize={12} domain={["auto", "auto"]} />
              <Tooltip />
              <Line type="monotone" dataKey="rating" stroke="hsl(221.2 83.2% 53.3%)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
