import { describe, expect, it, vi } from "vitest";
import { activateDemoPlan, nextDemoPeriod } from "@/lib/billing/demo";
import type { SupabaseClient } from "@supabase/supabase-js";

function mockClient() {
  const upsert = vi.fn<
    (payload: Record<string, unknown>) => Promise<{ error: { message: string } | null; data: unknown }>
  >(async () => ({ error: null, data: null }));
  const insert = vi.fn<
    (payload: Record<string, unknown>) => Promise<{ error: { message: string } | null; data: unknown }>
  >(async () => ({ error: null, data: null }));

  const table = (name: string) => ({
    name,
    upsert,
    insert,
  });

  return {
    client: { from: table } as unknown as SupabaseClient,
    upsert,
    insert,
  };
}

describe("nextDemoPeriod", () => {
  it("produces a 30 day window", () => {
    const period = nextDemoPeriod();
    const start = new Date(period.start).getTime();
    const end = new Date(period.end).getTime();
    expect(end - start).toBe(30 * 24 * 60 * 60 * 1000);
  });
});

describe("activateDemoPlan", () => {
  it("upserts the subscription and inserts billing history", async () => {
    const { client, upsert, insert } = mockClient();
    const result = await activateDemoPlan(client, "user-1", "pro");

    expect(result.plan).toBe("pro");
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledTimes(1);

    const subscriptionPayload = upsert.mock.calls[0][0];
    expect(subscriptionPayload.user_id).toBe("user-1");
    expect(subscriptionPayload.plan).toBe("pro");
    expect(subscriptionPayload.plan_limit).toBe(25);
    expect(subscriptionPayload.payment_status).toBe("demo");

    const billingPayload = insert.mock.calls[0][0];
    expect(billingPayload.plan).toBe("pro");
    expect(billingPayload.status).toBe("demo");
  });

  it("throws when the subscription upsert fails", async () => {
    const { client, upsert } = mockClient();
    upsert.mockResolvedValueOnce({ error: { message: "boom" } } as never);

    await expect(activateDemoPlan(client, "user-1", "free")).rejects.toThrow("boom");
  });
});
