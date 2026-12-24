// src/components/champions/ChampionsMusic.tsx
// The host's own track for the opening and the cup lift. It stays in this browser and is
// never uploaded, so nobody else receives a copy of the recording.
"use client";

import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ownAnthemName, playAnthem, setOwnAnthem, stopAnthem } from "@/lib/champions-intro";
import { quietButton } from "./ChampionsRegistration";

export function ChampionsMusic() {
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void ownAnthemName().then(setName);
    return () => stopAnthem();
  }, []);

  const change = async (file: File | null) => {
    stopAnthem(50);
    setPlaying(false);
    try {
      await setOwnAnthem(file);
      setName(file?.name ?? null);
      setError(null);
    } catch {
      setError("This browser could not keep the file.");
    }
  };
  const toggle = () => {
    if (playing) stopAnthem();
    else playAnthem().catch(() => setError("This file could not be played."));
    setPlaying(!playing);
  };

  return (
    <div>
      <h3 className="text-sm font-semibold text-white">Anthem on this device</h3>
      <p className="mt-1 text-sm text-slate-300">
        <bdi>{name ?? "Our own anthem"}</bdi>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          ref={input}
          type="file"
          accept="audio/*"
          aria-label="Anthem file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void change(file);
          }}
        />
        <Button type="button" variant="ghost" className={quietButton} onClick={() => input.current?.click()}>
          Choose a file
        </Button>
        <Button type="button" variant="ghost" className={quietButton} onClick={toggle}>
          {playing ? "Stop" : "Listen"}
        </Button>
        {name && (
          <Button type="button" variant="ghost" className={quietButton} onClick={() => void change(null)}>
            Back to our own
          </Button>
        )}
      </div>
      <p className="mt-2 text-sm text-slate-300">Only you hear it. The file is not uploaded.</p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-amber-200">
          {error}
        </p>
      )}
    </div>
  );
}
