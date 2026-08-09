import type { DashboardJob } from "@/lib/jobs";
import type { MissingField } from "@/lib/automation/fields";

export type ApplicationStatus =
  | "queued"
  | "detecting_fields"
  | "missing_profile_info"
  | "in_progress"
  | "pending_confirmation"
  | "submitted"
  | "failed";

export type JobApplication = {
  id: string;
  job_id: string;
  user_id: string;
  status: ApplicationStatus;
  platform: string | null;
  browserbase_session_id: string | null;
  browserbase_session_url: string | null;
  detected_fields: unknown;
  missing_fields: MissingField[];
  error_message: string | null;
  error_details: unknown;
  failure_screenshot_path: string | null;
  cover_letter: string | null;
  attempts: number;
  submitted_at: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
  job?: DashboardJob;
};
