import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.18),_transparent_38%),linear-gradient(135deg,_rgba(248,250,252,0.98),_rgba(240,244,255,1))]">
      <header className="border-b border-border/70 bg-background/70 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <span className="text-xs font-semibold">CP</span>
            </div>
            <span className="text-sm font-medium">CareerPilot AI</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" render={<Link href="/sign-in" />}>
              Sign in
            </Button>
            <Button size="sm" render={<Link href="/sign-up" />}>
              Get started
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-8 px-6 py-20 text-center">
        <div className="rounded-3xl border border-border/70 bg-background/80 p-8 shadow-[0_18px_60px_-30px_rgba(15,23,42,0.35)] backdrop-blur sm:p-12">
          <div className="space-y-4">
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Apply smarter with AI
            </h1>
            <p className="mx-auto max-w-2xl text-lg leading-8 text-muted-foreground">
              Tailored resumes, cover letters, and application tracking — powered
              by AI to help you land your next role faster.
            </p>
          </div>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button size="lg" className="h-11 px-6 text-sm" render={<Link href="/sign-up" />}>
              Create free account
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-11 px-6 text-sm"
              render={<Link href="/sign-in" />}
            >
              Sign in
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
