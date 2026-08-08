import Link from "next/link";

export function AuthLayout({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.08fr_0.92fr]">
      <div className="relative hidden min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.28),_transparent_40%),linear-gradient(135deg,_#111827,_#1f2a44)] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, oklch(0.55 0.2 264) 0%, transparent 45%), radial-gradient(circle at 80% 80%, oklch(0.45 0.15 200) 0%, transparent 40%)",
          }}
        />
        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-white/10 ring-1 ring-white/20">
              <span className="text-sm font-semibold text-white">CP</span>
            </div>
            <span className="text-sm font-medium text-white/90">
              CareerPilot AI
            </span>
          </Link>
        </div>

        <div className="relative z-10 space-y-8">
          <blockquote className="space-y-4">
            <p className="text-2xl font-medium leading-snug tracking-tight text-white">
              Land your dream job with AI-powered applications tailored to every
              role.
            </p>
            <footer className="text-sm text-white/60">
              Smart resumes, cover letters, and application tracking — all in
              one place.
            </footer>
          </blockquote>

          <ul className="space-y-3 text-sm text-white/70">
            <li className="flex items-center gap-2.5">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs text-white">
                ✓
              </span>
              Tailored resumes for every job posting
            </li>
            <li className="flex items-center gap-2.5">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs text-white">
                ✓
              </span>
              AI-generated cover letters in seconds
            </li>
            <li className="flex items-center gap-2.5">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs text-white">
                ✓
              </span>
              Track all your applications in one dashboard
            </li>
          </ul>
        </div>

        <p className="relative z-10 text-xs text-white/40">
          © {new Date().getFullYear()} CareerPilot AI
        </p>
      </div>

      <div className="flex min-h-screen flex-col items-center justify-center bg-[linear-gradient(135deg,_rgba(248,250,252,0.98),_rgba(240,244,255,1))] px-6 py-12 sm:px-12 lg:px-16">
        <div className="mb-8 flex w-full max-w-xl items-center justify-between lg:hidden">
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <span className="text-xs font-semibold">CP</span>
            </div>
            <span className="text-sm font-medium">CareerPilot AI</span>
          </Link>
        </div>

        <div className="w-full max-w-2xl space-y-8">
          <div className="space-y-3 text-center lg:text-left">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              {title}
            </h1>
            <p className="text-sm leading-6 text-muted-foreground sm:text-base">
              {subtitle}
            </p>
          </div>

          <div className="space-y-6 rounded-[28px] border border-border/70 bg-background/95 p-6 shadow-[0_24px_80px_-40px_rgba(15,23,42,0.38)] backdrop-blur sm:p-8 lg:p-10">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
