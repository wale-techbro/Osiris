import { describe, expect, it } from "vitest";
import {
  intelligenceReportSchema,
  marketScoutResultSchema,
  researchRequestSchema,
  riskAssessmentSchema,
} from "./schemas";

describe("research boundary schemas", () => {
  it("rejects oversized questions", () => {
    expect(
      researchRequestSchema.safeParse({
        subject: "BTC",
        question: "x".repeat(2001),
      }).success,
    ).toBe(false);
  });

  it("accepts a bounded research request", () => {
    expect(
      researchRequestSchema.safeParse({
        subject: "BTC/USD",
        question: "What changed today?",
      }).success,
    ).toBe(true);
  });
});

describe("intelligence report schema", () => {
  it("requires confidence to stay in the 0–1 range", () => {
    const report = {
      id: "e76b0c35-85d2-4ba0-9cf8-f3a06cf7f19e",
      subject: "BTC/USD",
      summary: "A sourced summary.",
      generatedAt: "2026-12-07T10:00:00.000Z",
      confidence: 1.2,
      status: "partial",
      findings: [],
      evidence: [],
      risks: [],
      limitations: ["No market provider configured."],
    };
    expect(intelligenceReportSchema.safeParse(report).success).toBe(false);
  });
});

describe("specialist output schemas", () => {
  it("requires market signals to carry rule and observation provenance", () => {
    expect(
      marketScoutResultSchema.safeParse({
        observedAt: "2026-12-07T10:00:00.000Z",
        observationWindow: "1h",
        signals: [
          {
            instrument: "BTC/USD",
            kind: "price_move",
            direction: "up",
            measuredValue: 3.2,
            unit: "%",
            ruleId: "return-3pct-1h",
            observationIds: [],
          },
        ],
        limitations: [],
      }).success,
    ).toBe(false);
  });

  it("accepts a risk assessment with an explicit rationale", () => {
    expect(
      riskAssessmentSchema.safeParse({
        risks: [],
        unresolvedChecks: [],
        confidenceRationale: "No verified source data yet.",
      }).success,
    ).toBe(true);
  });
});
