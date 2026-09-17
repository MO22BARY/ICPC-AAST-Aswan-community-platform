import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AswanNavbar } from "@/components/theme/AswanNavbar";
import { AswanFooter } from "@/components/theme/AswanFooter";

export default function NotFound() {
  return (
    <div
      className="min-h-screen flex flex-col bg-[#f6ecda] text-[#362214]"
      style={{ backgroundImage: "url('/images/parchment-background.png')" }}
    >
      <AswanNavbar />
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16 text-center">
        <h1 className="font-serif text-4xl sm:text-5xl font-extrabold uppercase tracking-wider text-[#382313] mb-4">
          404 - Page Not Found
        </h1>
        <p className="text-sm sm:text-base text-[#543b27] max-w-md mb-8">
          The scroll or chamber you are looking for has vanished into the desert sands.
        </p>
        <Link href="/">
          <Button className="bg-[#184e60] hover:bg-[#123e4d] text-white font-bold uppercase tracking-wider text-xs px-6 py-3 rounded">
            Return Home
          </Button>
        </Link>
      </main>
      <AswanFooter />
    </div>
  );
}
