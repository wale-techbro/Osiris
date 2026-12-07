import { z } from "zod";

export const agentRoleSchema = z.enum([
  "market_scout",
  "research",
  "risk_analyst",
  "intelligence_synthesis",
]);

export const evidenceSchema = z.object({
  id: z.string().min(1),
  claim: z.string().min(1),
  sourceName: z.string().min(1),
  sourceUrl: z.url(),
  observedAt: z.iso.datetime(),
  publishedAt: z.iso.datetime().optional(),
});

export const riskSchema = z.object({
  category: z.enum([
    "volatility",
    "liquidity",
    "event",
    "data_quality",
    "model_uncertainty",
  ]),
  severity: z.enum(["low", "moderate", "high"]),
  explanation: z.string().min(1),
  evidenceIds: z.array(z.string().min(1)),
});

export const intelligenceReportSchema = z.object({
  id: z.string().uuid(),
  subject: z.string().min(1),
  market: z.string().min(1),
  signalTitle: z.string().min(1),
  observedEvent: z.string().min(1),
  summary: z.string().min(1),
  generatedAt: z.iso.datetime(),
  confidence: z.number().min(0).max(1),
  confidenceRationale: z.string().min(1),
  status: z.enum(["complete", "partial"]),
  findings: z.array(z.string()),
  evidence: z.array(evidenceSchema),
  risks: z.array(riskSchema),
  limitations: z.array(z.string()),
});

export const researchRequestSchema = z.object({
  subject: z.string().trim().min(2).max(200),
  question: z.string().trim().min(5).max(2000),
});

export const investigationRequestSchema = researchRequestSchema.extend({
  assetId: z.string().regex(/^[a-z0-9-]{2,80}$/),
});

export const modelSynthesisSchema = z.object({
  signalTitle: z.string().min(1).max(120),
  summary: z.string().min(1).max(600),
  confidenceRationale: z.string().min(1).max(400),
});

export const marketScoutResultSchema = z.object({
  observedAt: z.iso.datetime(),
  observationWindow: z.string().min(1),
  signals: z.array(
    z.object({
      instrument: z.string().min(1),
      kind: z.enum([
        "price_move",
        "volume_spike",
        "volatility_shift",
        "data_anomaly",
      ]),
      direction: z.enum(["up", "down", "neutral"]),
      measuredValue: z.number(),
      unit: z.string().min(1),
      ruleId: z.string().min(1),
      observationIds: z.array(z.string().min(1)).min(1),
    }),
  ),
  limitations: z.array(z.string()),
});

export const researchResultSchema = z.object({
  findings: z.array(
    z.object({
      claim: z.string().min(1),
      evidenceIds: z.array(z.string().min(1)),
    }),
  ),
  evidence: z.array(evidenceSchema),
  conflicts: z.array(z.string()),
  limitations: z.array(z.string()),
});

export const riskAssessmentSchema = z.object({
  risks: z.array(
    riskSchema.extend({ evidenceIds: z.array(z.string().min(1)) }),
  ),
  unresolvedChecks: z.array(z.string()),
  confidenceRationale: z.string().min(1),
});

export type AgentRole = z.infer<typeof agentRoleSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
export type Risk = z.infer<typeof riskSchema>;
export type IntelligenceReport = z.infer<typeof intelligenceReportSchema>;
export type ResearchRequest = z.infer<typeof researchRequestSchema>;
export type InvestigationRequest = z.infer<typeof investigationRequestSchema>;
export type MarketScoutResult = z.infer<typeof marketScoutResultSchema>;
export type ResearchResult = z.infer<typeof researchResultSchema>;
export type RiskAssessment = z.infer<typeof riskAssessmentSchema>;
