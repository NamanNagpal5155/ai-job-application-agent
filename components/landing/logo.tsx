import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-8 items-center justify-center rounded-xl bg-linear-to-br from-primary to-indigo-500 text-primary-foreground shadow-sm",
        className
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-4" stroke="currentColor" strokeWidth="2.2">
        <path
          d="M13 2.5 4.5 13.5h5L11 21.5l8.5-11h-5L13 2.5Z"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-sm font-semibold tracking-tight text-foreground">
        CareerPilot AI
      </span>
    </span>
  );
}
