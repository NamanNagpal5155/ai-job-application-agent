import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardShell from "@/components/dashboard/dashboard-shell";
import { DashboardProfile, DashboardResume } from "@/lib/resume";
import { getPlan, remainingApplies } from "@/lib/subscriptions";

function isMissingResumesTableError(error: { code?: string; message?: string } | null) {
  if (!error) {
    return false;
  }

  return (
    error.code === "42P01" ||
    error.message?.includes("public.resumes") ||
    error.message?.includes("schema cache")
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { section, checkout } = await searchParams;
  const sectionParam = Array.isArray(section) ? section[0] : section;
  const checkoutParam = Array.isArray(checkout) ? checkout[0] : checkout;

  let initialNotice: string | null = null;
  if (checkoutParam === "success") {
    initialNotice = "Your subscription is active. Enjoy your AI applies!";
  } else if (checkoutParam === "cancelled") {
    initialNotice = "Checkout was cancelled. No changes were made.";
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/sign-in?redirect=/dashboard");
  }

  const [profileResult, resumesResult] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("resumes")
      .select("*")
      .eq("user_id", user.id)
      .order("uploaded_at", { ascending: false }),
  ]);

  if (profileResult.error) {
    throw new Error(profileResult.error.message);
  }

  if (resumesResult.error && !isMissingResumesTableError(resumesResult.error)) {
    throw new Error(resumesResult.error.message);
  }

  const profile = profileResult.data as DashboardProfile | null;
  const resumeRows = resumesResult.error ? [] : resumesResult.data ?? [];

  const resumes: DashboardResume[] = await Promise.all(
    resumeRows.map(async (resume) => {
      const signedUrl = await supabase.storage
        .from("resumes")
        .createSignedUrl(resume.file_path, 60 * 60);

      return {
        ...(resume as DashboardResume),
        downloadUrl: signedUrl.data?.signedUrl ?? null,
      };
    })
  );

  const today = new Date().toISOString().slice(0, 10);

  const [subscriptionResult, usageResult] = await Promise.all([
    supabase.from("user_subscriptions").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("subscription_usage")
      .select("ai_applies_count")
      .eq("user_id", user.id)
      .eq("usage_date", today)
      .maybeSingle(),
  ]);

  const subscription =
    !subscriptionResult.error && subscriptionResult.data ? subscriptionResult.data : null;
  const usedToday =
    !usageResult.error && usageResult.data
      ? ((usageResult.data.ai_applies_count as number | undefined) ?? 0)
      : 0;

  const plan = getPlan(subscription?.plan as string | null | undefined);

  const subscriptionInfo = {
    plan: plan.id,
    plan_name: plan.name,
    unlimited: plan.unlimited,
    used_today: usedToday,
    remaining: remainingApplies(subscription?.plan as string | null | undefined, usedToday),
    status: subscription?.status ?? "inactive",
  };

  const hasResume = Boolean(profile?.resume_uploaded_at || resumes.length > 0);
  const hasProfileInfo = Boolean(
    profile?.full_name ||
      profile?.headline ||
      profile?.summary ||
      (Array.isArray(profile?.skills) && profile.skills.length > 0)
  );

  const name =
    profile?.full_name ??
    user.user_metadata?.full_name ??
    user.user_metadata?.name ??
    user.email?.split("@")[0];

  return (
    <DashboardShell
      name={name ?? null}
      email={user.email}
      profile={profile}
      resumes={resumes}
      needsOnboarding={!hasResume || !hasProfileInfo}
      initialSection={sectionParam}
      initialNotice={initialNotice}
      subscription={subscriptionInfo}
    />
  );
}
