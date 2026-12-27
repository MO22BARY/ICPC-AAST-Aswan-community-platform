// src/components/codeforces/HeaderPeak.tsx

/** The snow-capped peak that stands in the top bar of the two winter looks. */
export function HeaderPeak() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 44"
      className="pointer-events-none absolute bottom-0 left-1/2 hidden h-10 w-52 -translate-x-1/2 opacity-85 winter:lg:block arctic:lg:block"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M10 44C42 40 74 22 110 4C146 22 178 40 210 44H10Z"
        strokeWidth="1"
        className="fill-[#7f9fb1]/45 stroke-[#5c7e92] arctic:fill-[#1e4b6e]/55 arctic:stroke-[#38bdf8]"
      />
      <path
        d="M110 4L92 17L101 15L107 20L114 15L121 19L128 16L110 4Z"
        className="fill-[#fdfbf6] arctic:fill-[#cffafe]"
      />
    </svg>
  );
}
