// src/components/champions/ChampionsStadium.tsx
// The ground of the opening standing still, with every lamp lit, drawn once per size.
"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { SETTLED, drawIntro } from "./intro-scene";

/** `focus` is how far down the screen the light behind the cup stands, 0 to 1. */
export function ChampionsStadium({ className, focus }: { className?: string; focus?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      const ctx = canvas.getContext("2d");
      if (!w || !h || !ctx) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.scale(ratio, ratio);
      drawIntro(ctx, w, h, SETTLED, focus);
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(canvas);
    return () => watch.disconnect();
  }, [focus]);
  return <canvas ref={ref} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 h-full w-full", className)} />;
}
