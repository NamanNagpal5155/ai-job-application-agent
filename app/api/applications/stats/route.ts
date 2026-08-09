import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMaxApplicationsPerHour } from "@/lib/config";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: rows, error } = await supabase
    .from("job_applications")
    .select("status, created_at")
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const byStatus: Record<string, number> = {};
  const byDay: Record<string, number> = {};
  const now = new Date();
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000).getTime();
  let usedThisHour = 0;

  for (const row of rows ?? []) {
    byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;

    const created = typeof row.created_at === "string" ? row.created_at : "";
    if (created) {
      const day = created.slice(0, 10);
      byDay[day] = (byDay[day] ?? 0) + 1;

      if (new Date(created).getTime() >= hourAgo) {
        usedThisHour += 1;
      }
    }
  }

  const byStatusData = Object.entries(byStatus).map(([status, count]) => ({
    status,
    count,
  }));

  const weekly: { date: string; count: number }[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(now);
    day.setDate(day.getDate() - offset);
    const key = day.toISOString().slice(0, 10);
    weekly.push({ date: key, count: byDay[key] ?? 0 });
  }

  return NextResponse.json({
    byStatus: byStatusData,
    weekly,
    hourlyUsage: {
      used: usedThisHour,
      limit: getMaxApplicationsPerHour(),
    },
  });
}
