// src/hooks/use-server-clock.ts
"use client";

import { useEffect, useState } from "react";
import { formatServerTime } from "@/lib/server-time";

export function useServerClock(intervalMs = 1000): string {
  const [serverTime, setServerTime] = useState("");

  useEffect(() => {
    const updateTime = () => setServerTime(formatServerTime(new Date()));
    updateTime();
    const interval = setInterval(updateTime, intervalMs);
    return () => clearInterval(interval);
  }, [intervalMs]);

  return serverTime;
}
