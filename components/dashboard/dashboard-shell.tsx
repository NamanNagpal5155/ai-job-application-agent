"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ResumeUploadDialog } from "@/components/dashboard/resume-upload-dialog";
import { ProfileSection } from "@/components/dashboard/profile-section";
import { ResumeSection } from "@/components/dashboard/resume-section";
import { DashboardProfile, DashboardResume } from "@/lib/resume";

type DashboardShellProps = {
  name: string | null;
  email?: string | null;
  profile: DashboardProfile | null;
  resumes: DashboardResume[];
  needsOnboarding: boolean;
};

const navItems = [
  { id: "jobs", label: "Jobs", badge: "J" },
  { id: "resume", label: "Resume", badge: "R" },
  { id: "profile", label: "Profile", badge: "P" },
  { id: "status", label: "Application Status", badge: "A" },
] as const;

export default function DashboardShell({
  name,
  email,
  profile,
  resumes,
  needsOnboarding,
}: DashboardShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeSection, setActiveSection] = useState<(typeof navItems)[number]["id"]>("jobs");

  const displayName = name ?? email?.split("@")[0] ?? "there";
  const activeLabel = navItems.find((item) => item.id === activeSection)?.label ?? "Dashboard";
  const resumeCount = resumes.length;

  return (
    <div className="relative flex min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(99,102,241,0.18),transparent_38%),linear-gradient(135deg,rgba(248,250,252,0.98),rgba(240,244,255,1))] text-foreground">
      <ResumeUploadDialog open={needsOnboarding} />

      <aside
        className={cn(
          "flex flex-col border-r border-border/70 bg-background/90 backdrop-blur-xl transition-all duration-300",
          collapsed ? "w-20" : "w-72"
        )}
      >
        <div className="flex items-center justify-between border-b border-border/70 px-4 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-primary to-indigo-500 text-sm font-semibold text-primary-foreground shadow-sm">
              CP
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">CareerPilot AI</p>
                <p className="truncate text-xs text-muted-foreground">Career OS</p>
              </div>
            )}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? "›" : "‹"}
          </Button>
        </div>

        <nav className="flex-1 space-y-2 px-3 py-4">
          {navItems.map((item) => {
            const isActive = item.id === activeSection;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-all",
                  isActive
                    ? "border-primary/20 bg-primary/10 text-primary shadow-sm"
                    : "border-transparent bg-transparent text-muted-foreground hover:border-border/70 hover:bg-muted/50 hover:text-foreground"
                )}
                aria-label={item.label}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-background/80 text-sm font-semibold ring-1 ring-black/5">
                  {item.badge}
                </span>
                {!collapsed && <span className="text-sm font-medium">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-border/70 p-3">
          <div className="rounded-2xl border border-border/70 bg-muted/40 p-3">
            {!collapsed ? (
              <>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                    Billing / Credits
                  </span>
                  <span className="rounded-full bg-muted px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                    Coming soon
                  </span>
                </div>

                <div className="rounded-xl bg-background/80 px-3 py-3 shadow-sm">
                  <p className="text-xs text-muted-foreground">Available credits</p>
                  <div className="mt-1 flex items-end justify-between">
                    <span className="text-2xl font-semibold tracking-tight">Unavailable</span>
                    <span className="text-xs text-muted-foreground">billing flow not set up</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="mt-3 flex w-full cursor-not-allowed items-center justify-between rounded-xl px-2 py-2 text-sm font-medium text-muted-foreground opacity-60"
                >
                  <span>Profile Settings unavailable</span>
                  <span aria-hidden="true">—</span>
                </button>
              </>
            ) : (
              <div className="flex justify-center">
                <div className="rounded-xl bg-background/80 px-2 py-2 text-xs font-semibold text-muted-foreground">
                  ?
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      <main className="flex-1 px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
        <div className="flex h-full flex-col rounded-[28px] border border-border/70 bg-background/80 p-4 shadow-[0_20px_80px_-35px_rgba(15,23,42,0.35)] backdrop-blur sm:p-6">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Welcome back</p>
              <h1 className="text-2xl font-semibold tracking-tight">{displayName}</h1>
            </div>
            <div className="rounded-full border border-border/70 bg-muted/50 px-3 py-1.5 text-sm text-muted-foreground">
              {email ?? "Signed in securely"}
            </div>
          </header>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/70 bg-background/90 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Resume uploads</p>
              <p className="mt-2 text-2xl font-semibold">{resumeCount}</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background/90 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Profile status</p>
              <p className="mt-2 text-sm font-medium">{profile?.summary ? "Auto-filled" : "Needs review"}</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background/90 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Current view</p>
              <p className="mt-2 text-sm font-medium">{activeLabel}</p>
            </div>
          </div>

          <section className="mt-6 flex flex-1 flex-col gap-6 px-1 py-2 lg:px-2 lg:py-4">
            {activeSection === "profile" && (
              <ProfileSection key={profile?.updated_at ?? profile?.resume_uploaded_at ?? "profile"} profile={profile} />
            )}
            {activeSection === "resume" && <ResumeSection resumes={resumes} />}
            {activeSection === "jobs" && (
              <div className="flex flex-1 items-center justify-center rounded-[24px] border border-dashed border-border/70 bg-muted/25 px-6 py-12 text-center">
                <div className="max-w-xl space-y-3">
                  <p className="text-sm font-semibold uppercase tracking-[0.26em] text-muted-foreground">
                    Jobs
                  </p>
                  <h2 className="text-2xl font-semibold tracking-tight">This section is intentionally blank for now.</h2>
                  <p className="text-sm leading-6 text-muted-foreground">
                    We will add the job discovery experience here next.
                  </p>
                </div>
              </div>
            )}
            {activeSection === "status" && (
              <div className="flex flex-1 items-center justify-center rounded-[24px] border border-dashed border-border/70 bg-muted/25 px-6 py-12 text-center">
                <div className="max-w-xl space-y-3">
                  <p className="text-sm font-semibold uppercase tracking-[0.26em] text-muted-foreground">
                    Application Status
                  </p>
                  <h2 className="text-2xl font-semibold tracking-tight">No application data yet.</h2>
                  <p className="text-sm leading-6 text-muted-foreground">
                    This area will later show submissions, follow-ups, and interview progress.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
