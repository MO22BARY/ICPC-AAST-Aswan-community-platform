// src/components/theme/AswanLogo.tsx
import Link from "next/link";
import Image from "next/image";

export function AswanLogo({ className = "h-16 w-16" }: { className?: string }) {
  return (
    <Link href="/" className="inline-block relative group" title="ICPC AAST Aswan Community">
      <div className="relative flex flex-col items-center">
        {/* We can use the cropped badge image or the vector logo */}
        <div className="relative h-28 w-24 overflow-hidden rounded-b-md border-x border-b border-[#c29e6c] bg-[#fbf6ec] shadow-md sm:h-36 sm:w-32">
          <Image
            src="/images/aswan-logo.png"
            alt="ICPC AAST Aswan logo"
            fill
            sizes="128px"
            className="object-cover"
          />
        </div>
      </div>
    </Link>
  );
}
