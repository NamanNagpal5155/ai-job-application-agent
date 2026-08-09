"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { ResumeUploadDialog } from "@/components/dashboard/resume-upload-dialog";
import { ProfileSection } from "@/components/dashboard/profile-section";
import { ResumeSection } from "@/components/dashboard/resume-section";
import { JobsSection } from "@/components/dashboard/jobs/jobs-section";
import { SavedJobsSection } from "@/components/dashboard/jobs/saved-jobs-section";
import { ApplicationsSection } from "@/components/dashboard/jobs/applications-section";
import { BillingSection } from "@/components/dashboard/jobs/billing-section";
import {
  BriefcaseBusiness,
  Bookmark,
  FileText,
  UserRound,
  ClipboardList,
  CreditCard,
  Settings,
  CheckCircle2,
  LogOut,
  Loader2,
} from "lucide-react";
import { DashboardProfile, DashboardResume } from "@/lib/resume";
import { ThemeToggle } from "@/components/theme-toggle";

type DashboardShellProps = {
  name: string | null;
  email?: string | null;
  profile: DashboardProfile | null;
  resumes: DashboardResume[];
  needsOnboarding: boolean;
  initialSection?: string;
  initialNotice?: string | null;
  subscription?: {
    plan: string;
    plan_name: string;
    unlimited: boolean;
    used_today: number;
    remaining: number | null;
    status: string;
  } | null;
};

const navItems = [
  { id: "jobs", label: "Jobs", icon: BriefcaseBusiness },
  { id: "saved", label: "Saved Jobs", icon: Bookmark },
  { id: "resume", label: "Resume", icon: FileText },
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "status", label: "Application Status", icon: ClipboardList },
  { id: "billing", label: "Billing & Subscription", icon: CreditCard },
] as const;

type SectionId = (typeof navItems)[number]["id"];

export default function DashboardShell({
  name,
  email,
  profile,
  resumes,
  needsOnboarding,
  initialSection,
  initialNotice,
  subscription,
}: DashboardShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [resumeDialogOpen, setResumeDialogOpen] = useState(needsOnboarding);
  const router = useRouter();
  const supabase = createClient();
  const [activeSection, setActiveSection] = useState<SectionId>(() =>
    initialSection &&
    (navItems as ReadonlyArray<{ id: string }>).some((item) => item.id === initialSection)
      ? (initialSection as SectionId)
      : "jobs"
  );
  const [notice] = useState<string | null>(initialNotice ?? null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    if (params.get("section") || params.get("checkout")) {
      const url = new URL(window.location.href);
      url.searchParams.delete("section");
      url.searchParams.delete("checkout");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const displayName = name ?? email?.split("@")[0] ?? "there";
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const activeLabel = navItems.find((item) => item.id === activeSection)?.label ?? "Dashboard";
  const resumeCount = resumes.length;
  const planName = subscription?.plan_name ?? "Free";

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
      router.push("/sign-in");
      router.refresh();
    } catch {
      setSigningOut(false);
    }
  }

  return (
    <div className="relative flex min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(99,102,241,0.18),transparent_38%),linear-gradient(135deg,rgba(248,250,252,0.98),rgba(240,244,255,1))] text-foreground">
      <ResumeUploadDialog
        open={resumeDialogOpen}
        onOpenChange={setResumeDialogOpen}
        preventClose={needsOnboarding}
        onUploaded={() => {
          setResumeDialogOpen(false);
          setActiveSection("profile");
        }}
      />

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

        <nav className="flex-1 space-y-1.5 px-3 py-4">
          {navItems.map((item) => {
            const isActive = item.id === activeSection;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-all",
                  isActive
                    ? "border-primary/20 bg-primary/10 text-primary shadow-sm"
                    : "border-transparent bg-transparent text-muted-foreground hover:border-border/70 hover:bg-muted/50 hover:text-foreground"
                )}
                aria-label={item.label}
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-xl",
                    isActive ? "bg-primary/15 text-primary" : "bg-background/80 text-muted-foreground ring-1 ring-black/5"
                  )}
                >
                  <Icon className="size-4" />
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
                  <span className="rounded-full bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary">
                    {planName}
                  </span>
                </div>

                <div className="rounded-xl bg-background/80 px-3 py-3 shadow-sm">
                  <p className="text-xs text-muted-foreground">AI applies left today</p>
                  <div className="mt-1 flex items-end justify-between">
                    <span className="text-2xl font-semibold tracking-tight">
                      {subscription?.unlimited ? "∞" : (subscription?.remaining ?? "—")}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {subscription?.unlimited ? "Unlimited" : "of today's limit"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveSection("billing")}
                  className="mt-3 flex w-full items-center justify-between rounded-xl px-2 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/60"
                >
                  <span className="flex items-center gap-2">
                    <CreditCard className="size-4" />
                    Manage billing
                  </span>
                  <span aria-hidden="true">›</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection("profile")}
                  className="mt-1 flex w-full items-center justify-between rounded-xl px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                >
                  <span className="flex items-center gap-2">
                    <Settings className="size-4" />
                    Profile settings
                  </span>
                  <span aria-hidden="true">›</span>
                </button>

                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="mt-1 flex w-full items-center justify-between rounded-xl px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground disabled:opacity-60"
                >
                  <span className="flex items-center gap-2">
                    {signingOut ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <LogOut className="size-4" />
                    )}
                    {signingOut ? "Signing out…" : "Sign out"}
                  </span>
                </button>

                <div className="mt-2 flex items-center gap-3 border-t border-border/70 pt-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{displayName}</p>
                    {email && <p className="truncate text-xs text-muted-foreground">{email}</p>}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <span className="rounded-xl bg-background/80 px-2 py-2 text-xs font-semibold text-muted-foreground">
                  {subscription?.unlimited ? "∞" : (subscription?.remaining ?? "?")}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSection("billing")}
                  className="rounded-xl bg-background/80 p-2 text-muted-foreground"
                  aria-label="Billing"
                >
                  <CreditCard className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="rounded-xl bg-background/80 p-2 text-muted-foreground"
                  aria-label="Sign out"
                >
                  {signingOut ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <LogOut className="size-4" />
                  )}
                </button>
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
            <div className="flex items-center gap-3">
              <div className="rounded-full border border-border/70 bg-muted/50 px-3 py-1.5 text-sm text-muted-foreground">
                {email ?? "Signed in securely"}
              </div>
              <ThemeToggle />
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

          {notice && (
            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-4 shrink-0" />
              {notice}
            </div>
          )}

          <section className="mt-6 flex flex-1 flex-col gap-6 px-1 py-2 lg:px-2 lg:py-4">
            {activeSection === "profile" && (
              <ProfileSection
                key={profile?.updated_at ?? profile?.resume_uploaded_at ?? "profile"}
                profile={profile}
                onUploadResume={() => setResumeDialogOpen(true)}
              />
            )}
            {activeSection === "resume" && (
              <ResumeSection
                resumes={resumes}
                onUploadResume={() => setResumeDialogOpen(true)}
              />
            )}
            {activeSection === "jobs" && <JobsSection name={displayName} profile={profile} />}
            {activeSection === "saved" && <SavedJobsSection />}
            {activeSection === "status" && <ApplicationsSection />}
            {activeSection === "billing" && <BillingSection />}
          </section>
        </div>
      </main>
    </div>
  );
}
