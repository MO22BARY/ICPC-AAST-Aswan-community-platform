// src/components/common/CommunityEmblem.tsx
import React from "react";
import { AswanEmblem } from "@/components/common/AswanEmblem";
import { COMMUNITY } from "@/config/community";

/** The community's own logo from src/config/community.ts, or the built-in emblem when none is set. */
export function CommunityEmblem({ size }: { size: number }) {
  if (!COMMUNITY.logo) return <AswanEmblem size={size} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={COMMUNITY.logo}
      alt={`${COMMUNITY.name} logo`}
      width={size}
      height={size}
      loading="lazy"
      className="block object-contain"
      style={{ width: size, height: size }}
    />
  );
}
