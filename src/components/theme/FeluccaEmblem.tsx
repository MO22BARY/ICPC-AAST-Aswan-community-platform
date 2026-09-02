// src/components/theme/FeluccaEmblem.tsx
export function FeluccaEmblem({
  className = "w-48 h-48",
  showPillars = false,
}: {
  className?: string;
  showPillars?: boolean;
}) {
  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <svg
        viewBox="0 0 200 200"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-sm"
      >
        {/* Ancient Temple Pillars in the background if enabled */}
        {showPillars && (
          <g opacity="0.85">
            {/* Left Pillar 1 */}
            <rect x="24" y="55" width="8" height="60" fill="#a06e45" rx="1" />
            <rect x="21" y="51" width="14" height="5" fill="#845532" rx="1" />
            <rect x="21" y="113" width="14" height="5" fill="#845532" rx="1" />

            {/* Left Pillar 2 */}
            <rect x="42" y="55" width="8" height="60" fill="#a06e45" rx="1" />
            <rect x="39" y="51" width="14" height="5" fill="#845532" rx="1" />
            <rect x="39" y="113" width="14" height="5" fill="#845532" rx="1" />

            {/* Right Pillar 1 */}
            <rect x="150" y="55" width="8" height="60" fill="#a06e45" rx="1" />
            <rect x="147" y="51" width="14" height="5" fill="#845532" rx="1" />
            <rect x="147" y="113" width="14" height="5" fill="#845532" rx="1" />

            {/* Right Pillar 2 */}
            <rect x="168" y="55" width="8" height="60" fill="#a06e45" rx="1" />
            <rect x="165" y="51" width="14" height="5" fill="#845532" rx="1" />
            <rect x="165" y="113" width="14" height="5" fill="#845532" rx="1" />
          </g>
        )}

        {/* Circular Outer Ring */}
        <circle cx="100" cy="100" r="76" stroke="#c8a877" strokeWidth="5" fill="#faf6ee" />
        <circle cx="100" cy="100" r="70" stroke="#dfcbab" strokeWidth="1.5" fill="none" />

        {/* Mast */}
        <line x1="98" y1="36" x2="98" y2="135" stroke="#4a2e19" strokeWidth="3.5" strokeLinecap="round" />

        {/* Lateen Curved Triangular Sail */}
        <path
          d="M98 38C98 38 68 76 68 126C82 124 98 122 98 122V38Z"
          fill="#ede2cf"
          stroke="#5a3920"
          strokeWidth="2"
        />
        <path
          d="M98 38C98 38 124 72 124 120C110 122 98 122 98 122V38Z"
          fill="#f6eee1"
          stroke="#5a3920"
          strokeWidth="2"
        />

        {/* Code Bracket on the Sail </> */}
        <text
          x="96"
          y="93"
          textAnchor="middle"
          fontSize="22"
          fontWeight="bold"
          fontFamily="monospace"
          fill="#144b5c"
        >
          &lt;/&gt;
        </text>

        {/* Boat Hull */}
        <path
          d="M60 126C60 126 78 144 100 144C122 144 140 126 140 126L134 135C124 147 108 150 100 150C92 150 76 147 66 135L60 126Z"
          fill="#4c2c16"
          stroke="#381e0e"
          strokeWidth="1.5"
        />

        {/* Nile Blue Water Waves */}
        <path
          d="M48 148C58 144 68 152 78 148C88 144 98 152 108 148C118 144 128 152 138 148C148 144 156 150 156 150"
          stroke="#5294a7"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M42 158C52 154 62 162 72 158C82 154 92 162 102 158C112 154 122 162 132 158C142 154 152 160 162 156"
          stroke="#7ebccb"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </div>
  );
}
