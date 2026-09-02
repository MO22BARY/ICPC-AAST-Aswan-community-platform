// src/components/theme/AnkhIcon.tsx
export function AnkhIcon({ className = "h-8 w-8 text-[#5c3a21]" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 120"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Upper loop of the Ankh */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M50 8C38 8 28 18 28 32C28 44 36 54 44 58V62H20C17 62 15 64.5 15 67.5C15 70.5 17 73 20 73H44V112C44 115 46.5 118 50 118C53.5 118 56 115 56 112V73H80C83 73 85 70.5 85 67.5C85 64.5 83 62 80 62H56V58C64 54 72 44 72 32C72 18 62 8 50 8ZM50 20C57 20 62 25 62 32C62 39 57 48 50 51C43 48 38 39 38 32C38 25 43 20 50 20Z"
      />
    </svg>
  );
}

export function AnkhDivider({ title }: { title?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 my-2 w-full max-w-md mx-auto">
      <div className="h-[2px] flex-1 bg-gradient-to-r from-transparent via-[#b38f5f] to-[#734823]" />
      <AnkhIcon className="h-5 w-5 text-[#734823]" />
      <div className="h-[2px] flex-1 bg-gradient-to-l from-transparent via-[#b38f5f] to-[#734823]" />
    </div>
  );
}
