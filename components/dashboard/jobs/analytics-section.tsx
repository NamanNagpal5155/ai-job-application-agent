"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { BarChart3, Hourglass, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

type AnalyticsProps = {
  refreshSignal: number;
};

type Stats = {
  byStatus: { status: string; count: number }[];
  weekly: { date: string; count: number }[];
  hourlyUsage: { used: number; limit: number };
};

const STATUS_LABELS: Record<string, string> = {
  queued: "Queued",
  detecting_fields: "Detecting fields",
  missing_profile_info: "Needs info",
  in_progress: "Filling",
  pending_confirmation: "Needs confirmation",
  submitted: "Submitted",
  failed: "Failed",
};

const EMPTY_STATS: Stats = {
  byStatus: [],
  weekly: [],
  hourlyUsage: { used: 0, limit: 10 },
};

export function AnalyticsSection({ refreshSignal }: AnalyticsProps) {
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/applications/stats");
        if (!response.ok) return;

        const payload = (await response.json()) as Stats;
        if (!cancelled) {
          setStats(payload);
        }
      } catch {
        // Keep last-known stats on transient failures.
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  const statusConfig = {
    count: { label: "Applications", color: "#6366f1" },
  } satisfies ChartConfig;

  const weeklyConfig = {
    count: { label: "Applications", color: "#10b981" },
  } satisfies ChartConfig;

  const hasData = stats.byStatus.length > 0 || stats.weekly.some((entry) => entry.count > 0);

  return (
    <Card className="border-border/70 bg-background/90 shadow-sm">
      <CardContent className="space-y-5 px-5 py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <BarChart3 className="size-4 text-primary" />
            Analytics
          </h3>
          <div className="flex items-center gap-2 rounded-full border border-border/70 bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
            <Hourglass className="size-3.5" />
            Applications this hour:{" "}
            <span className="font-semibold tabular-nums text-foreground">
              {stats.hourlyUsage.used} / {stats.hourlyUsage.limit}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : !hasData ? (
          <p className="rounded-xl border border-dashed border-border/70 bg-muted/25 px-4 py-8 text-center text-xs text-muted-foreground">
            No application activity yet. Start an AI application from the Jobs page and your stats will show up here.
          </p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Applications by status</p>
              <ChartContainer config={statusConfig} className="h-[220px]">
                <BarChart data={stats.byStatus} margin={{ left: 0, right: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="status"
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                    tickFormatter={(value) => STATUS_LABELS[String(value)] ?? String(value)}
                  />
                  <YAxis allowDecimals={false} width={26} tickLine={false} axisLine={false} />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        labelFormatter={(value) =>
                          STATUS_LABELS[String(value)] ?? String(value)
                        }
                      />
                    }
                  />
                  <Bar dataKey="count" fill="var(--color-count)" radius={4} />
                </BarChart>
              </ChartContainer>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Applications per day (last 7 days)</p>
              <ChartContainer config={weeklyConfig} className="h-[220px]">
                <LineChart data={stats.weekly} margin={{ left: 0, right: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => format(new Date(String(value)), "EEE")}
                  />
                  <YAxis allowDecimals={false} width={26} tickLine={false} axisLine={false} />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        labelFormatter={(value) => format(new Date(String(value)), "EEE, MMM d")}
                      />
                    }
                  />
                  <Line
                    dataKey="count"
                    type="monotone"
                    stroke="var(--color-count)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ChartContainer>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
