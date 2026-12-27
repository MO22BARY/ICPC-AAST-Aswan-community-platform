// src/components/codeforces/CommunityMark.tsx
import { CommunityEmblem } from "@/components/common/CommunityEmblem";
import { COMMUNITY } from "@/config/community";

/** The community's logo: the camp's crest on the two winter looks, its own emblem on the others. */
export function CommunityMark({ size }: { size: number }) {
  return (
    <>
      <div className="relative hidden shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#9ecce2] bg-[#faf6ec] shadow-[0_0_14px_rgba(126,188,218,0.45),inset_0_1px_0_rgba(255,255,255,0.95)] winter:flex arctic:flex">
        {/* Lazy, so a look that hides it never downloads it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={COMMUNITY.winterLogo}
          alt={`${COMMUNITY.name} Winter Camp Emblem`}
          width={size}
          height={size}
          loading="lazy"
          className="block object-cover"
          style={{ width: size, height: size }}
        />
      </div>
      <div className="relative hidden shrink-0 items-center justify-center overflow-hidden rounded-lg border border-amber-500/40 bg-black night:flex classic:flex">
        <CommunityEmblem size={size} />
      </div>
    </>
  );
}
