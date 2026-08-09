import { ClipboardList, FileText, Globe, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const items: { label: string; icon: LucideIcon }[] = [
  { label: "Resume Intelligence", icon: FileText },
  { label: "AI Job Matching", icon: Sparkles },
  { label: "Application Tracking", icon: ClipboardList },
  { label: "Browser Assistance", icon: Globe },
];

export function TrustStrip() {
  return (
    <section
      aria-label="Capabilities"
      className="border-y border-border/50 bg-muted/20"
    >
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <p className="text-center text-xs font-medium uppercase tracking-[0.22em] text-muted-foreground">
          Built for modern job seekers
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center justify-center gap-2.5 rounded-xl border border-border/60 bg-background/60 px-3 py-3 text-sm font-medium text-foreground"
              >
                <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                {item.label}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
