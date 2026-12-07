import { describe, expect, it } from "vitest";
import { isWithinEventContextWindow } from "./investigation";

const now = Date.parse("2026-12-07T00:00:00Z");

describe("isWithinEventContextWindow", () => {
  it("accepts dated records inside the 90-day context window", () => {
    expect(isWithinEventContextWindow("2026-11-01T00:00:00Z", now)).toBe(true);
  });

  it("rejects historical records outside the context window", () => {
    expect(isWithinEventContextWindow("2018-09-29T00:00:00Z", now)).toBe(false);
  });

  it("rejects missing or invalid dates", () => {
    expect(isWithinEventContextWindow(undefined, now)).toBe(false);
    expect(isWithinEventContextWindow("not-a-date", now)).toBe(false);
  });

  it("accepts near-term future event dates", () => {
    expect(isWithinEventContextWindow("2027-01-15T00:00:00Z", now)).toBe(true);
  });
});
