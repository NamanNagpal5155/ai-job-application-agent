"use client";

import { CircleCheckBig, CircleDashed, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import {
  computeProfileCompleteness,
  completenessTone,
} from "@/lib/profile-completeness";
import type { DashboardProfile } from "@/lib/resume";

type ProfileCompletenessCardProps = {
  profile: DashboardProfile | null | undefined;
  className?: string;
};

export function ProfileCompletenessCard({
  profile,
  className,
}: ProfileCompletenessCardProps) {
  const completeness = computeProfileCompleteness(profile);
  const tone = completenessTone(completeness.percent);

  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - completeness.percent / 100);

  const StatusIcon =
    completeness.percent < 40 ? CircleAlert : completeness.percent < 75 ? CircleDashed : CircleCheckBig;

  return (
    <Card
      className={cn(
        "border-border/70 bg-background/90 shadow-sm",
        className
      )}
    >
      <CardContent className="flex flex-col items-center gap-4 px-6 py-6 text-center">
        <div className="relative size-28">
          <svg viewBox="0 0 100 100" className="size-full -rotate-90">
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              strokeWidth="9"
              className="stroke-muted"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              strokeWidth="9"
              strokeLinecap="round"
              stroke={tone.stroke}
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={cn("text-2xl font-semibold tracking-tight", tone.text)}>
              {completeness.percent}%
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              complete
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <p className={cn("flex items-center justify-center gap-1.5 text-sm font-medium", tone.text)}>
            <StatusIcon className="size-4" />
            {tone.label}
          </p>
          <p className="text-xs text-muted-foreground">
            {completeness.presentCount} of {completeness.totalCount} sections filled in
          </p>
        </div>

        {completeness.missing.length > 0 && (
          <div className="w-full space-y-1.5 rounded-2xl border border-border/70 bg-muted/30 p-3 text-left">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Still missing
            </p>
            <ul className="space-y-1">
              {completeness.missing.map((field) => (
                <li
                  key={field.key}
                  className="flex items-center gap-2 text-xs text-muted-foreground"
                >
                  <span className="size-1.5 shrink-0 rounded-full bg-amber-400" />
                  {field.label}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
