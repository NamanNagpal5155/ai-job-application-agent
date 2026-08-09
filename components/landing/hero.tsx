import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroDashboard } from "@/components/landing/hero-dashboard";

export function Hero() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 pb-16 pt-14 text-center sm:px-6 sm:pt-16 lg:px-8 lg:pt-24">
      <div className="animate-landing-up">
        <a
          href="#features"
          className="group inline-flex items-center gap-2.5 rounded-full border border-border/70 bg-background/60 px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-sm backdrop-blur transition-colors hover:border-border hover:text-foreground"
        >
          <span
            className="size-1.5 animate-landing-dot rounded-full bg-primary"
            aria-hidden="true"
          />
          Your AI job search assistant
          <ArrowRight
            className="size-3 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </a>
      </div>

      <h1 className="mx-auto mt-6 max-w-4xl animate-landing-up text-balance text-[40px] font-semibold leading-[1.06] tracking-tight text-foreground sm:text-[52px] lg:text-[76px] [animation-delay:80ms]">
        Your job search,{" "}
        <br className="hidden sm:block" />
        <span className="bg-linear-to-r from-primary via-indigo-500 to-violet-500 bg-clip-text text-transparent">
          on autopilot.
        </span>
      </h1>

      <p className="mx-auto mt-6 max-w-[650px] animate-landing-up text-base leading-relaxed text-muted-foreground sm:text-lg [animation-delay:160ms]">
        Discover relevant jobs, tailor every application, and keep your entire
        job search organized — with AI doing the repetitive work.
      </p>

      <div className="mt-9 flex animate-landing-up flex-col items-center justify-center gap-3 sm:flex-row [animation-delay:240ms]">
        <Button
          size="lg"
          className="h-12 w-full px-8 text-sm shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/25 sm:w-auto"
          render={<Link href="/sign-up" />}
        >
          Start Applying Free
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="h-12 w-full px-8 text-sm transition-all hover:-translate-y-0.5 hover:bg-input/40 sm:w-auto"
          render={<Link href="#how-it-works" />}
        >
          See How It Works
        </Button>
      </div>

      <p className="mt-5 flex animate-landing-up flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground [animation-delay:300ms]">
        No credit card required
        <span aria-hidden="true" className="text-border">
          •
        </span>
        Set up in minutes
      </p>

      <HeroDashboard />
    </section>
  );
}
