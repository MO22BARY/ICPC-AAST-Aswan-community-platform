// src/app/page.tsx
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Trophy, Users, ListChecks, Activity } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-background to-muted">
      <header className="container flex items-center justify-between py-6">
        <div className="flex items-center gap-2 font-bold text-lg">
          <Trophy className="h-6 w-6 text-primary" />
          ICPC AAST Aswan
        </div>
        <nav className="flex gap-3">
          <Button variant="ghost" asChild>
            <Link href="/login">Login</Link>
          </Button>
          <Button asChild>
            <Link href="/register">Join the Community</Link>
          </Button>
        </nav>
      </header>

      <section className="container flex flex-col items-center gap-6 py-24 text-center">
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
          Train. Track. <span className="text-primary">Compete.</span>
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">
          The official training hub for ICPC AAST Aswan — squad-based mentorship, standardized
          roadmaps, and automatic Codeforces progress tracking, all in one place.
        </p>
        <div className="flex gap-3">
          <Button size="lg" asChild>
            <Link href="/register">Get Started</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/login">I already have an account</Link>
          </Button>
        </div>
      </section>

      <section className="container grid gap-6 pb-24 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <Users className="mb-2 h-6 w-6 text-primary" />
            <CardTitle>Squad Mentorship</CardTitle>
            <CardDescription>
              Mentors lead dedicated squads, tracking each trainee&apos;s consistency and progress.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <ListChecks className="mb-2 h-6 w-6 text-primary" />
            <CardTitle>Dual-Task System</CardTitle>
            <CardDescription>
              Follow the standardized global roadmap, or dive into squad-specific sheets targeting
              your weaknesses.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <Activity className="mb-2 h-6 w-6 text-primary" />
            <CardTitle>Automated Tracking</CardTitle>
            <CardDescription>
              Your Codeforces solves and rating sync automatically — no manual logging required.
            </CardDescription>
          </CardHeader>
        </Card>
      </section>
    </main>
  );
}
