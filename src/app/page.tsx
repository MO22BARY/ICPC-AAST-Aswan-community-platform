// src/app/page.tsx
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { AswanNavbar } from "@/components/theme/AswanNavbar";
import { AswanFooter } from "@/components/theme/AswanFooter";
import { Trophy, Laptop, Users, Brain, ArrowRight } from "lucide-react";

export default function HomePage() {
  return (
    <div
      className="min-h-screen flex flex-col bg-[#f6ecda] text-[#362214] selection:bg-[#184e60] selection:text-white"
      style={{ backgroundImage: "url('/images/parchment-background.png')" }}
    >
      {/* Top Navigation */}
      <AswanNavbar />

      {/* ========================================================
       * HERO SECTION
       * ======================================================== */}
      <div className="h-[31px] w-full overflow-hidden bg-[#f6ecda]">
        <Image
          src="/images/nubian-banner.png"
          alt=""
          width={1021}
          height={62}
          className="h-[31px] w-full object-cover object-top"
          aria-hidden="true"
        />
      </div>
      <section className="relative overflow-hidden bg-[#d4b899]">
        <div className="relative z-0 h-[235px] sm:h-[320px] lg:h-[390px]">
          <Image
            src="/images/nile-hero.png"
            alt="Aswan Nile landscape with the community felucca"
            fill
            priority
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-[#3e2515]/20" />
        </div>

        <div className="relative z-10 -mt-20 flex flex-col items-center px-4 pb-10 sm:-mt-28 lg:-mt-36">
          <div className="w-full max-w-5xl border border-[#eadbc1] bg-[#fffefb]/90 px-5 py-6 text-center shadow-xl backdrop-blur-sm sm:px-10 sm:py-8">
            <h1 className="font-serif text-3xl font-extrabold tracking-[0.08em] text-[#3b2413] uppercase sm:text-5xl lg:text-6xl">
              ICPC AAST Aswan
            </h1>
            <p className="mt-1 text-sm font-bold tracking-[0.35em] text-[#86592f] uppercase sm:text-lg">
              Community
            </p>
            <div className="mx-auto my-3 h-px max-w-xl bg-[#9b7042]" />
            <p className="font-serif text-sm font-bold tracking-[0.2em] text-[#4a301a] uppercase sm:text-lg">
              Competitive Programming
            </p>
          </div>
          <div className="mt-[-1.5rem] rounded-md bg-[#184e60]/95 p-1 shadow-xl sm:mt-[-1.75rem]">
            <Link href="/register">
              <Button className="rounded-md bg-[#184e60] px-10 py-6 text-sm font-bold uppercase tracking-widest text-white transition-all hover:scale-[1.02] hover:bg-[#123e4d] sm:text-base">
                Start Coding
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Geometric Nubian Tribal Divider */}
      <div className="h-[31px] w-full overflow-hidden bg-[#f6ecda]">
        <Image
          src="/images/nubian-banner.png"
          alt=""
          width={1021}
          height={62}
          className="h-[31px] w-full object-cover object-top"
          aria-hidden="true"
        />
      </div>

      {/* ========================================================
       * ABOUT US & MISSION SECTION
       * ======================================================== */}
      <section id="about" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Felucca Community Story */}
          <div className="lg:col-span-5 space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full border border-[#c4a476] bg-[#fbf6ec] p-1 flex-shrink-0">
                <svg viewBox="0 0 100 100" className="w-full h-full">
                  <path d="M50 15C50 15 35 40 35 65C45 64 55 62 55 62V15Z" fill="#ede2cf" stroke="#5a3920" strokeWidth="1.5" />
                  <path d="M50 15C50 15 65 38 65 62C55 64 50 62 50 62V15Z" fill="#f8f1e6" stroke="#5a3920" strokeWidth="1.5" />
                  <text x="50" y="47" textAnchor="middle" fontSize="13" fontWeight="bold" fontFamily="monospace" fill="#144b5c">&lt;/&gt;</text>
                  <path d="M30 65C30 65 40 76 50 76C60 76 70 65 70 65L65 71C60 77 53 79 50 79C47 79 40 77 35 71L30 65Z" fill="#4c2c16" />
                  <path d="M22 78C30 75 38 80 46 78C54 75 62 80 70 78C78 75 84 79 84 79" stroke="#5294a7" strokeWidth="3" strokeLinecap="round" fill="none" />
                </svg>
              </div>
              <div>
                <h2 className="font-serif text-lg sm:text-xl font-bold tracking-wider text-[#382313] uppercase">
                  Felucca Community
                </h2>
                <p className="text-xs text-[#86592f] font-semibold tracking-wide">
                  AASTMT Aswan Campus • Upper Egypt
                </p>
              </div>
            </div>

            <div className="border-l-2 border-[#caa572] pl-4 space-y-3">
              <h3 className="font-serif text-xl sm:text-2xl font-bold tracking-wider text-[#382313] uppercase">
                About Us
              </h3>
              <p className="text-sm leading-relaxed text-[#543b27]">
                The official ICPC community at the Arab Academy for Science, Technology and Maritime
                Transport (AASTMT) Aswan Campus. We empower passionate problem solvers and algorithmic
                thinkers through rigorous training, mentorship squads, and team simulations on the serene
                banks of the Nile River.
              </p>
              <p className="text-sm leading-relaxed text-[#543b27]">
                From foundational data structures to world-class contest strategy, our community equips
                students to represent Upper Egypt on the regional (ECPC / ACPC) and global stage.
              </p>
            </div>

            <div>
              <Link href="/register">
                <Button className="bg-[#184e60] hover:bg-[#123e4d] text-white font-bold uppercase tracking-wider text-xs px-6 py-3 rounded shadow-xs">
                  Start Coding
                </Button>
              </Link>
            </div>
          </div>

          {/* Right Column: 4 Mission Cards */}
          <div id="teams" className="lg:col-span-7 space-y-6">
            <h3 className="font-serif text-xl sm:text-2xl font-bold tracking-widest text-[#382313] uppercase text-center lg:text-left">
              Our Mission
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Card 1: Trophy */}
              <Card className="bg-[#fffdf9] border border-[#d6be9a] shadow-xs hover:border-[#b38f5f] transition-all">
                <CardHeader className="pb-2">
                  <div className="w-10 h-10 rounded-full bg-[#fbf6ec] border border-[#dfcaab] flex items-center justify-center mb-2">
                    <Trophy className="h-5 w-5 text-[#9a6a34]" />
                  </div>
                  <CardTitle className="font-serif text-base font-bold text-[#382313] uppercase tracking-wide">
                    Trophy
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-[#5a422d] leading-relaxed">
                    Strives to empower teams for excellence and victory in ECPC, ACPC, and the ICPC World Finals.
                  </p>
                </CardContent>
              </Card>

              {/* Card 2: Laptop */}
              <Card className="bg-[#fffdf9] border border-[#d6be9a] shadow-xs hover:border-[#b38f5f] transition-all">
                <CardHeader className="pb-2">
                  <div className="w-10 h-10 rounded-full bg-[#fbf6ec] border border-[#dfcaab] flex items-center justify-center mb-2">
                    <Laptop className="h-5 w-5 text-[#9a6a34]" />
                  </div>
                  <CardTitle className="font-serif text-base font-bold text-[#382313] uppercase tracking-wide">
                    Laptop
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-[#5a422d] leading-relaxed">
                    We nurture continuous problem-solving mastery, data structures, and advanced algorithm design.
                  </p>
                </CardContent>
              </Card>

              {/* Card 3: Teams */}
              <Card className="bg-[#fffdf9] border border-[#d6be9a] shadow-xs hover:border-[#b38f5f] transition-all">
                <CardHeader className="pb-2">
                  <div className="w-10 h-10 rounded-full bg-[#fbf6ec] border border-[#dfcaab] flex items-center justify-center mb-2">
                    <Users className="h-5 w-5 text-[#9a6a34]" />
                  </div>
                  <CardTitle className="font-serif text-base font-bold text-[#382313] uppercase tracking-wide">
                    Teams
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-[#5a422d] leading-relaxed">
                    Our team culture cultivates synergy, collective focus, and mutual growth across all squads.
                  </p>
                </CardContent>
              </Card>

              {/* Card 4: Brain */}
              <Card className="bg-[#fffdf9] border border-[#d6be9a] shadow-xs hover:border-[#b38f5f] transition-all">
                <CardHeader className="pb-2">
                  <div className="w-10 h-10 rounded-full bg-[#fbf6ec] border border-[#dfcaab] flex items-center justify-center mb-2">
                    <Brain className="h-5 w-5 text-[#9a6a34]" />
                  </div>
                  <CardTitle className="font-serif text-base font-bold text-[#382313] uppercase tracking-wide">
                    Brain
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-[#5a422d] leading-relaxed">
                    Developing deep analytical intuition, logical reasoning, and mental endurance for 5-hour contests.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================
       * UPCOMING EVENTS SECTION
       * ======================================================== */}
      <section id="events" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="text-center mb-8">
          <h3 className="font-serif text-2xl sm:text-3xl font-extrabold tracking-widest text-[#382313] uppercase">
            Upcoming Events
          </h3>
          <p className="text-xs sm:text-sm text-[#86592f] font-semibold mt-1">
            Training bootcamps, contest simulations, and community meetups
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Event 1 */}
          <div className="bg-[#fffefb] border border-[#d6be9a] rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-shadow">
            <div className="relative h-48 w-full bg-[#e8decd]">
              <Image
                src="/images/event-training-1.jpg"
                alt="Team Training Session at Aswan Dam"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#184e60] bg-[#eef5f7] px-2 py-0.5 rounded">
                Bootcamp
              </span>
              <h4 className="font-serif text-base font-bold text-[#382313]">
                Team Training Sessions
              </h4>
              <p className="text-xs text-[#70533a]">
                Live contest simulation by the Aswan Nile with mentor problem breakdowns.
              </p>
            </div>
          </div>

          {/* Event 2 */}
          <div className="bg-[#fffefb] border border-[#d6be9a] rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-shadow">
            <div className="relative h-48 w-full bg-[#e8decd]">
              <Image
                src="/images/event-training-2.jpg"
                alt="Nile-side Contest Simulation"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#184e60] bg-[#eef5f7] px-2 py-0.5 rounded">
                Simulation
              </span>
              <h4 className="font-serif text-base font-bold text-[#382313]">
                ECPC Qualifier Simulation
              </h4>
              <p className="text-xs text-[#70533a]">
                5-hour unassisted team contest simulating official national qualifiers.
              </p>
            </div>
          </div>

          {/* Event 3 */}
          <div className="bg-[#fffefb] border border-[#d6be9a] rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-shadow">
            <div className="relative h-48 w-full bg-[#e8decd]">
              <Image
                src="/images/hero-aswan.jpg"
                alt="Algorithmic Sprint"
                fill
                className="object-cover object-center"
              />
            </div>
            <div className="p-4 space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#184e60] bg-[#eef5f7] px-2 py-0.5 rounded">
                Workshop
              </span>
              <h4 className="font-serif text-base font-bold text-[#382313]">
                Graph & DP Masterclass
              </h4>
              <p className="text-xs text-[#70533a]">
                Deep-dive training covering flows, segment trees, and dynamic programming tricks.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 text-center">
          <Link href="/scoreboard">
            <Button variant="outline" className="border-[#184e60] text-[#184e60] hover:bg-[#184e60] hover:text-white font-bold uppercase tracking-wider text-xs px-6 py-2.5">
              View Community Scoreboard <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <AswanFooter />
    </div>
  );
}
