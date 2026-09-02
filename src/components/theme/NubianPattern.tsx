// src/components/theme/NubianPattern.tsx
export function NubianPattern({ className = "w-full my-4" }: { className?: string }) {
  return (
    <div className={`overflow-hidden select-none ${className}`} aria-hidden="true">
      <svg
        width="100%"
        height="24"
        viewBox="0 0 400 24"
        preserveAspectRatio="repeat-x"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-6 block"
      >
        <defs>
          <pattern id="nubian-triangles" width="80" height="24" patternUnits="userSpaceOnUse">
            {/* Top border line */}
            <line x1="0" y1="2" x2="80" y2="2" stroke="#b8935c" strokeWidth="1.5" />

            {/* Triangle 1: Terracotta */}
            <polygon points="0,2 20,2 10,18" fill="#b85437" />
            {/* Inverted Triangle 1: Sand Gold */}
            <polygon points="10,18 30,18 20,2" fill="#dfa84a" />

            {/* Triangle 2: Deep Teal */}
            <polygon points="20,2 40,2 30,18" fill="#184e60" />
            {/* Inverted Triangle 2: Espresso Brown */}
            <polygon points="30,18 50,18 40,2" fill="#382315" />

            {/* Triangle 3: Warm Ochre */}
            <polygon points="40,2 60,2 50,18" fill="#dfa84a" />
            {/* Inverted Triangle 3: Terracotta */}
            <polygon points="50,18 70,18 60,2" fill="#b85437" />

            {/* Triangle 4: Espresso Brown */}
            <polygon points="60,2 80,2 70,18" fill="#382315" />
            {/* Inverted Triangle 4: Deep Teal */}
            <polygon points="70,18 90,18 80,2" fill="#184e60" />

            {/* Bottom border line */}
            <line x1="0" y1="20" x2="80" y2="20" stroke="#b8935c" strokeWidth="1.5" />
          </pattern>
        </defs>
        <rect width="100%" height="24" fill="url(#nubian-triangles)" />
      </svg>
    </div>
  );
}
