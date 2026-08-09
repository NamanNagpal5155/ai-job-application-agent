import { describe, expect, it } from "vitest";
import {
  canUseAiApply,
  getPlan,
  getPlanLimit,
  remainingApplies,
} from "@/lib/subscriptions";

describe("getPlan", () => {
  it("returns the free plan for unknown or missing ids", () => {
    expect(getPlan(null).id).toBe("free");
    expect(getPlan("bogus").id).toBe("free");
  });

  it("returns the requested plan", () => {
    expect(getPlan("pro").id).toBe("pro");
    expect(getPlan("unlimited").unlimited).toBe(true);
  });
});

describe("getPlanLimit", () => {
  it("returns the daily apply limit per plan", () => {
    expect(getPlanLimit("free")).toBe(5);
    expect(getPlanLimit("pro")).toBe(25);
    expect(getPlanLimit("unlimited")).toBeNull();
  });
});

describe("canUseAiApply", () => {
  it("blocks when the daily limit is reached", () => {
    expect(canUseAiApply("free", 5)).toBe(false);
    expect(canUseAiApply("pro", 25)).toBe(false);
  });

  it("allows within the limit", () => {
    expect(canUseAiApply("free", 4)).toBe(true);
  });

  it("always allows unlimited", () => {
    expect(canUseAiApply("unlimited", 1000)).toBe(true);
  });
});

describe("remainingApplies", () => {
  it("counts down and floors at zero", () => {
    expect(remainingApplies("free", 2)).toBe(3);
    expect(remainingApplies("free", 9)).toBe(0);
  });

  it("returns null for unlimited", () => {
    expect(remainingApplies("unlimited", 5)).toBeNull();
  });
});
